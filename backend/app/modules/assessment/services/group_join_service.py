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


class GroupJoinMixin:
    async def get_group(self, group_id: uuid.UUID) -> StudentGroup:
        """Fetch group with topic and members eagerly loaded."""
        stmt = (
            select(StudentGroup)
            .options(
                selectinload(StudentGroup.members).selectinload(GroupMember.student),
                selectinload(StudentGroup.topic),
            )
            .where(StudentGroup.id == group_id)
        )
        res = await self.db.execute(stmt)
        group = res.scalar_one_or_none()
        if not group:
            raise StudentGroupNotFoundException(str(group_id))
        return group

    async def join_group_by_code(
        self,
        assignment_id: uuid.UUID,
        user: User,
        join_code: str,
    ) -> GroupJoinRequest:
        """Request membership with a group code; the leader must approve it."""
        assignment = await self._get_assignment(assignment_id)
        role = await self._assert_enrolled(assignment.course_id, user, assignment)
        if role not in {"INSTRUCTOR", "TA", "ADMIN"} and getattr(assignment, "group_formation_mode", "SELF_FORM") == "INSTRUCTOR_ASSIGN":
            raise AssessmentAccessDeniedException("Bai tap nay do giang vien phan nhom, sinh vien khong the tu tham gia nhom.")
        now = datetime.now(timezone.utc)

        if assignment.group_formation_deadline and now > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()

        normalized_code = join_code.strip().upper()
        stmt = (
            select(StudentGroup)
            .where(
                StudentGroup.assignment_id == assignment_id,
                StudentGroup.join_code == normalized_code,
            )
            .options(
                selectinload(StudentGroup.members),
                selectinload(StudentGroup.topic),
            )
        )
        result = await self.db.execute(stmt)
        group = result.scalar_one_or_none()
        if not group:
            raise InvalidJoinCodeException(normalized_code)
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group.id).with_for_update().execution_options(populate_existing=True))
        group = await self.get_group(group.id)
        if group.is_finalized or group.is_archived:
            raise HTTPException(status_code=409, detail="Nhóm đã chốt danh sách, không nhận yêu cầu tham gia.")

        # BR-ROSTER-01: A student cannot be in more than 1 group for the same assignment
        check_stmt = (
            select(GroupMember)
            .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
            .where(
                StudentGroup.assignment_id == assignment_id,
                StudentGroup.is_archived.is_(False),
                GroupMember.student_id == user.id,
            )
        )
        existing_membership = (await self.db.execute(check_stmt)).scalar_one_or_none()
        if existing_membership:
            raise StudentAlreadyInGroupException()

        if assignment.group_max_size and len(group.members) >= assignment.group_max_size:
            raise GroupFullException()

        return await self._create_join_request(group, user)

    async def get_my_group(self, assignment_id: uuid.UUID, user: User) -> Optional[StudentGroup]:
        """Fetch the current student's group for an assignment, or None if not in any group."""
        await self._get_assignment(assignment_id)
        stmt = (
            select(StudentGroup)
            .join(GroupMember, GroupMember.group_id == StudentGroup.id)
            .options(
                selectinload(StudentGroup.members).selectinload(GroupMember.student),
                selectinload(StudentGroup.topic),
            )
            .where(
                StudentGroup.assignment_id == assignment_id,
                StudentGroup.is_archived.is_(False),
                GroupMember.student_id == user.id,
            )
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def join_group_by_id(self, group_id: uuid.UUID, user: User) -> GroupJoinRequest:
        """Request membership in an existing group; no roster change before approval."""
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        role = await self._assert_enrolled(assignment.course_id, user, assignment)
        if role not in {"INSTRUCTOR", "TA", "ADMIN"} and getattr(assignment, "group_formation_mode", "SELF_FORM") == "INSTRUCTOR_ASSIGN":
            raise AssessmentAccessDeniedException("Bai tap nay do giang vien phan nhom, sinh vien khong the tu tham gia nhom.")
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group.id).with_for_update().execution_options(populate_existing=True))
        group = await self.get_group(group.id)
        now = datetime.now(timezone.utc)

        if assignment.group_formation_deadline and now > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()

        if group.is_finalized or group.is_archived:
            raise HTTPException(status_code=409, detail="Nhóm đã chốt danh sách, không nhận yêu cầu tham gia.")

        check_stmt = (
            select(GroupMember)
            .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
            .where(
                StudentGroup.assignment_id == assignment.id,
                StudentGroup.is_archived.is_(False),
                GroupMember.student_id == user.id,
            )
        )
        existing_membership = (await self.db.execute(check_stmt)).scalar_one_or_none()
        if existing_membership:
            raise StudentAlreadyInGroupException()

        if assignment.group_max_size and len(group.members) >= assignment.group_max_size:
            raise GroupFullException()

        return await self._create_join_request(group, user)

    async def _create_join_request(self, group: StudentGroup, user: User) -> GroupJoinRequest:
        await self.db.scalar(select(StudentGroup.id).where(StudentGroup.id == group.id).with_for_update())
        pending = await self.db.scalar(select(GroupJoinRequest).where(
            GroupJoinRequest.group_id == group.id,
            GroupJoinRequest.requester_id == user.id,
            GroupJoinRequest.status == "PENDING",
        ))
        if pending:
            return pending
        request = GroupJoinRequest(group_id=group.id, requester_id=user.id, status="PENDING")
        self.db.add(request)
        await self.db.flush()
        assignment = await self._get_assignment(group.assignment_id)
        if group.leader_student_id:
            self.db.add(UserNotification(
                recipient_id=group.leader_student_id,
                course_id=assignment.course_id,
                event_type="GROUP_JOIN_REQUESTED",
                title="Yêu cầu tham gia nhóm",
                body=f"Sinh viên yêu cầu tham gia nhóm {group.group_name}.",
                target_type="GROUP",
                target_id=group.id,
                dedupe_key=f"group_join_req:{request.id}:{group.leader_student_id}",
                payload={"group_id": str(group.id), "requester_id": str(user.id)},
            ))
        self.db.add(OutboxEvent(
            event_type="assessment.group_join_requested", aggregate_type="GroupJoinRequest",
            aggregate_id=request.id,
            payload={
                "course_id": str(assignment.course_id), "assignment_id": str(assignment.id),
                "group_id": str(group.id), "group_name": group.group_name,
                "title": assignment.title, "recipient_ids": [str(group.leader_student_id)],
            }, status="PENDING",
        ))
        await self.db.commit()
        await self.db.refresh(request)
        return request

    async def list_group_join_requests(self, group_id: uuid.UUID, actor: User) -> List[GroupJoinRequest]:
        group = await self.get_group(group_id)
        role = await self._get_course_role((await self._get_assignment(group.assignment_id)).course_id, actor)
        if actor.id != group.leader_student_id and role not in {"INSTRUCTOR", "TA", "ADMIN"}:
            raise AssessmentAccessDeniedException("Chi truong nhom hoac giang vien moi xem duoc yeu cau.")
        result = await self.db.execute(
            select(GroupJoinRequest)
            .options(selectinload(GroupJoinRequest.requester))
            .where(GroupJoinRequest.group_id == group_id)
            .order_by(GroupJoinRequest.requested_at.desc())
        )
        return list(result.scalars().all())

    async def list_my_join_requests(self, assignment_id: uuid.UUID, actor: User) -> List[GroupJoinRequest]:
        assignment = await self._get_assignment(assignment_id)
        await self._assert_enrolled(assignment.course_id, actor, assignment)
        return list((await self.db.scalars(
            select(GroupJoinRequest)
            .join(StudentGroup, StudentGroup.id == GroupJoinRequest.group_id)
            .where(StudentGroup.assignment_id == assignment_id, GroupJoinRequest.requester_id == actor.id)
            .order_by(GroupJoinRequest.requested_at.desc())
        )).all())

    async def withdraw_group_join_request(self, request_id: uuid.UUID, actor: User) -> GroupJoinRequest:
        request = await self.db.scalar(select(GroupJoinRequest).where(GroupJoinRequest.id == request_id).with_for_update())
        if request is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu tham gia nhóm.")
        if request.requester_id != actor.id:
            raise AssessmentAccessDeniedException("Chỉ người gửi yêu cầu mới được rút yêu cầu.")
        if request.status != "PENDING":
            raise HTTPException(status_code=409, detail="Chỉ có thể rút yêu cầu đang chờ duyệt.")
        request.status = "WITHDRAWN"
        request.decided_at = datetime.now(timezone.utc)
        request.decided_by = actor.id
        request.decision_note = "Người gửi đã rút yêu cầu."
        await self.db.commit()
        await self.db.refresh(request)
        return request

    async def decide_group_join_request(
        self, request_id: uuid.UUID, actor: User, approved: bool, note: Optional[str] = None,
    ) -> GroupJoinRequest:
        request = await self.db.scalar(select(GroupJoinRequest).where(GroupJoinRequest.id == request_id).with_for_update())
        if request is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu tham gia nhóm.")
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == request.group_id).with_for_update().execution_options(populate_existing=True))
        group = await self.get_group(group.id)
        if actor.id != group.leader_student_id:
            raise AssessmentAccessDeniedException("Chi truong nhom moi duoc duyet yeu cau.")
        if request.status != "PENDING":
            raise HTTPException(status_code=409, detail="Yêu cầu này đã được xử lý.")
        assignment = await self._get_assignment(group.assignment_id)
        if assignment.group_formation_deadline and datetime.now(timezone.utc) > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()
        if group.is_finalized or group.is_archived:
            raise HTTPException(status_code=409, detail="Nhóm đã chốt hoặc lưu trữ, không thể thay đổi thành viên.")
        if approved:
            member_exists = await self.db.scalar(select(GroupMember.id).where(
                GroupMember.student_id == request.requester_id,
                GroupMember.group_id == group.id,
            ))
            any_membership = await self.db.scalar(
                select(GroupMember.id).join(StudentGroup, StudentGroup.id == GroupMember.group_id)
                .where(StudentGroup.assignment_id == group.assignment_id, GroupMember.student_id == request.requester_id)
            )
            member_count = await self.db.scalar(select(func.count()).select_from(GroupMember).where(GroupMember.group_id == group.id))
            if member_exists or any_membership:
                request.status = "REJECTED"
                note = note or "Sinh viên đã thuộc một nhóm trong bài tập này."
                approved = False
            elif assignment.group_max_size and (member_count or 0) >= assignment.group_max_size:
                raise GroupFullException()
            else:
                self.db.add(GroupMember(group_id=group.id, student_id=request.requester_id, role="MEMBER"))
        request.status = "ACCEPTED" if approved else "REJECTED"
        request.decided_at = datetime.now(timezone.utc)
        request.decided_by = actor.id
        request.decision_note = note
        self.db.add(UserNotification(
            recipient_id=request.requester_id,
            course_id=assignment.course_id,
            event_type="GROUP_JOIN_DECIDED",
            title="Kết quả yêu cầu tham gia nhóm",
            body=f"Yêu cầu tham gia nhóm {group.group_name} đã được {request.status}.",
            target_type="GROUP",
            target_id=group.id,
            dedupe_key=f"group_join_decided:{request.id}:{request.status}",
            payload={"group_id": str(group.id), "status": request.status},
        ))
        self.db.add(OutboxEvent(
            event_type="assessment.group_join_decided", aggregate_type="GroupJoinRequest",
            aggregate_id=request.id,
            payload={
                "course_id": str(assignment.course_id), "assignment_id": str(assignment.id),
                "group_id": str(group.id), "group_name": group.group_name,
                "title": assignment.title, "recipient_ids": [str(request.requester_id)],
                "decision": request.status,
            }, status="PENDING",
        ))
        await self.db.commit()
        await self.db.refresh(request)
        return request
