# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    ADLAS Team (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Group formation, topic selection, and orphan student assignment service (TV3)."""

from datetime import datetime, timezone
import secrets
from typing import List, Optional
import uuid
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.modules.assessment.exceptions import (
    AssessmentAccessDeniedException,
    AssessmentNotFoundException,
    GroupFormationDeadlinePassedException,
    GroupFullException,
    GroupTopicFullException,
    InvalidJoinCodeException,
    ProjectTopicNotFoundException,
    StudentAlreadyInGroupException,
    StudentGroupNotFoundException,
)
from app.modules.assessment.models import (
    Assignment,
    GroupMember,
    GroupJoinRequest,
    GroupLeaderNomination,
    GroupLeaderVote,
    GroupManagementAudit,
    ProjectTopic,
    StudentGroup,
)
from app.modules.course.models import CourseEnrollment
from app.modules.system.models import OutboxEvent, User, UserNotification


class GroupTopicMixin:
    async def create_topic(
        self,
        assignment_id: uuid.UUID,
        user: User,
        topic_code: str,
        title: str,
        description: Optional[str] = None,
        max_groups: int = 1,
    ) -> ProjectTopic:
        """Instructor registers a project topic."""
        assignment = await self._get_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, user)
        if assignment.topic_management_mode != "INSTRUCTOR_PROVIDED":
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "E-ASSESSMENT-TOPIC-MODE",
                    "message": "Không thể tạo danh mục đề tài khi bài tập dùng chế độ sinh viên đề xuất.",
                },
            )
        topic = ProjectTopic(
            assignment_id=assignment.id,
            topic_code=topic_code,
            title=title,
            description=description,
            max_groups=max_groups,
            current_groups_count=0,
            is_active=True,
        )
        self.db.add(topic)
        await self.db.commit()
        await self.db.refresh(topic)
        return topic

    async def list_topics(self, assignment_id: uuid.UUID, user: Optional[User] = None) -> List[ProjectTopic]:
        """List all active project topics for an assignment."""
        assignment = await self._get_assignment(assignment_id)
        if user is not None:
            await self._assert_enrolled(assignment.course_id, user, assignment)
        stmt = (
            select(ProjectTopic)
            .where(ProjectTopic.assignment_id == assignment_id, ProjectTopic.is_active.is_(True))
            .order_by(ProjectTopic.topic_code.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def select_topic(
        self,
        group_id: uuid.UUID,
        user: User,
        topic_id: uuid.UUID,
    ) -> StudentGroup:
        """Pessimistic lock topic selection (SELECT ... FOR UPDATE)."""
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        now = datetime.now(timezone.utc)

        if assignment.group_formation_deadline and now > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()

        if group.leader_student_id != user.id:
            raise AssessmentAccessDeniedException("Only the group leader may select a project topic.")

        await self._reserve_topic(group, topic_id)
        await self.db.commit()
        return await self.get_group(group.id)

    async def _reserve_topic(self, group: StudentGroup, topic_id: uuid.UUID) -> None:
        """Reserve topic with pessimistic lock to avoid race conditions."""
        stmt = (
            select(ProjectTopic)
            .where(ProjectTopic.id == topic_id, ProjectTopic.assignment_id == group.assignment_id)
            .with_for_update()
        )
        res = await self.db.execute(stmt)
        topic = res.scalar_one_or_none()
        if not topic:
            raise ProjectTopicNotFoundException(str(topic_id))

        if topic.current_groups_count >= topic.max_groups:
            raise GroupTopicFullException(topic.topic_code)

        if group.topic_id and group.topic_id != topic_id:
            prev_stmt = (
                select(ProjectTopic)
                .where(ProjectTopic.id == group.topic_id)
                .with_for_update()
            )
            prev_res = await self.db.execute(prev_stmt)
            prev_topic = prev_res.scalar_one_or_none()
            if prev_topic and prev_topic.current_groups_count > 0:
                prev_topic.current_groups_count -= 1

        topic.current_groups_count += 1
        group.topic_id = topic.id

    async def nominate_leader(self, group_id: uuid.UUID, actor: User, candidate_id: uuid.UUID):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        if not any(member.student_id == actor.id for member in group.members):
            raise AssessmentAccessDeniedException("Chỉ thành viên nhóm mới được ứng cử leader.")
        if actor.id != candidate_id:
            raise HTTPException(status_code=422, detail="Thành viên tự ứng cử; không thể đề cử thay người khác.")
        if not any(member.student_id == candidate_id for member in group.members):
            raise HTTPException(status_code=422, detail="Ứng viên phải đang là thành viên của nhóm.")
        await self.db.scalar(select(StudentGroup.id).where(StudentGroup.id == group.id).with_for_update())
        open_nomination = await self.db.scalar(select(GroupLeaderNomination.id).where(
            GroupLeaderNomination.group_id == group.id,
            GroupLeaderNomination.status == "OPEN",
        ))
        if open_nomination:
            raise HTTPException(status_code=409, detail="Nhóm đang có một ứng cử leader cần được biểu quyết.")
        existing = await self.db.scalar(select(GroupLeaderNomination).where(
            GroupLeaderNomination.group_id == group.id,
            GroupLeaderNomination.candidate_id == candidate_id,
            GroupLeaderNomination.status.in_(["OPEN", "CONFIRMED"]),
        ))
        if existing:
            raise HTTPException(status_code=409, detail="Ứng cử viên đã có trạng thái đang mở hoặc đã được xác nhận.")
        nomination = GroupLeaderNomination(group_id=group.id, candidate_id=candidate_id, nominated_by=actor.id)
        self.db.add(nomination)
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=actor.id, action="LEADER_NOMINATED", details={"candidate_id": str(candidate_id)}))
        await self.db.commit()
        return nomination

    async def vote_for_leader(self, group_id: uuid.UUID, nomination_id: uuid.UUID, actor: User, approved: bool = True):
        group = await self.get_group(group_id)
        if not any(member.student_id == actor.id for member in group.members):
            raise AssessmentAccessDeniedException("Chỉ thành viên nhóm mới được bỏ phiếu.")
        await self.db.scalar(select(StudentGroup.id).where(StudentGroup.id == group.id).with_for_update())
        nomination = await self.db.scalar(select(GroupLeaderNomination).where(
            GroupLeaderNomination.id == nomination_id,
            GroupLeaderNomination.group_id == group.id,
            GroupLeaderNomination.status == "OPEN",
        ).with_for_update())
        if not nomination:
            raise HTTPException(status_code=404, detail="Không tìm thấy ứng cử viên đang mở.")
        if actor.id == nomination.candidate_id:
            raise HTTPException(status_code=409, detail="Ứng cử viên không bỏ phiếu cho chính mình.")
        existing_ballot = await self.db.scalar(select(GroupLeaderVote.id).where(
            GroupLeaderVote.nomination_id == nomination.id,
            GroupLeaderVote.voter_id == actor.id,
        ))
        if existing_ballot:
            raise HTTPException(status_code=409, detail="Bạn đã bỏ phiếu cho nhóm này.")
        vote = GroupLeaderVote(group_id=group.id, nomination_id=nomination.id, voter_id=actor.id, decision="YES" if approved else "NO")
        self.db.add(vote)
        try:
            await self.db.flush()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(status_code=409, detail="Bạn đã bỏ phiếu cho nhóm này.") from exc
        member_count = len(group.members)
        vote_count = await self.db.scalar(select(func.count(GroupLeaderVote.id)).where(
            GroupLeaderVote.nomination_id == nomination.id,
            GroupLeaderVote.decision == "YES",
        ))
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=actor.id, action="LEADER_VOTED", details={"nomination_id": str(nomination.id), "decision": "YES" if approved else "NO"}))
        if not approved:
            nomination.status = "CANCELLED"
            nomination.closed_at = datetime.now(timezone.utc)
        elif vote_count >= member_count - 1:
            await self._set_leader(group, nomination.candidate_id)
            nomination.status = "CONFIRMED"
            nomination.closed_at = datetime.now(timezone.utc)
            await self.db.execute(
                __import__("sqlalchemy").update(GroupLeaderNomination)
                .where(GroupLeaderNomination.group_id == group.id, GroupLeaderNomination.id != nomination.id, GroupLeaderNomination.status == "OPEN")
                .values(status="CANCELLED", closed_at=datetime.now(timezone.utc))
            )
        await self.db.commit()
        return await self.get_leader_election(group.id, actor)

    async def _set_leader(self, group, candidate_id):
        group.leader_student_id = candidate_id
        for member in group.members:
            member.role = "LEADER" if member.student_id == candidate_id else "MEMBER"
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=candidate_id, action="LEADER_CONFIRMED", details={"candidate_id": str(candidate_id)}))

    async def get_leader_election(self, group_id: uuid.UUID, actor: User):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        role = await self._get_course_role(assignment.course_id, actor)
        if actor.id not in {member.student_id for member in group.members} and role not in {"INSTRUCTOR", "TA", "ADMIN"}:
            raise AssessmentAccessDeniedException("Bạn không thuộc nhóm này.")
        rows = (await self.db.execute(select(GroupLeaderNomination).where(GroupLeaderNomination.group_id == group.id).order_by(GroupLeaderNomination.created_at))).scalars().all()
        nominations = []
        for row in rows:
            votes = await self.db.scalar(select(func.count(GroupLeaderVote.id)).where(GroupLeaderVote.nomination_id == row.id))
            nominations.append({"id": str(row.id), "candidate_id": str(row.candidate_id), "status": row.status, "votes": int(votes or 0)})
        unresolved = bool(rows) and not any(row.status == "CONFIRMED" for row in rows)
        return {"group_id": group.id, "member_count": len(group.members), "nominations": nominations, "confirmed_leader_id": group.leader_student_id, "unresolved": unresolved}

    async def assign_group_leader(self, group_id: uuid.UUID, student_id: uuid.UUID, actor: User):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        await self._assert_instructor(assignment.course_id, actor)
        if student_id not in {member.student_id for member in group.members}:
            raise HTTPException(status_code=422, detail="Leader phải là thành viên hiện tại của nhóm.")
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group.id).with_for_update())
        await self._set_leader(group, student_id)
        await self.db.execute(
            __import__("sqlalchemy").update(GroupLeaderNomination)
            .where(GroupLeaderNomination.group_id == group.id, GroupLeaderNomination.status == "OPEN")
            .values(status="CANCELLED", closed_at=datetime.now(timezone.utc))
        )
        self.db.add(GroupManagementAudit(
            group_id=group.id, actor_id=actor.id, action="INSTRUCTOR_ASSIGNED_LEADER",
            details={"student_id": str(student_id)},
        ))
        await self.db.commit()
        return await self.get_group(group.id)
