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

from app.modules.assessment.services.group_assign_service import GroupAssignMixin
from app.modules.assessment.services.group_join_service import GroupJoinMixin
from app.modules.assessment.services.group_topic_service import GroupTopicMixin

class GroupService(GroupTopicMixin, GroupJoinMixin, GroupAssignMixin):
    """Service handling collaborative groups, topics, and auto-assignment."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def _get_course_role(self, course_id: uuid.UUID, user: User) -> Optional[str]:
        if str(getattr(user, "system_role", "") or "").upper() in {"ADMIN", "SUPER_ADMIN"}:
            return "ADMIN"
        stmt = select(CourseEnrollment.contextual_role).where(
            CourseEnrollment.course_id == course_id,
            CourseEnrollment.user_id == user.id,
            CourseEnrollment.enrollment_status == "ACTIVE",
        )
        res = await self.db.execute(stmt)
        return res.scalar_one_or_none()

    async def _assert_instructor(self, course_id: uuid.UUID, user: User) -> None:
        role = await self._get_course_role(course_id, user)
        if role not in {"INSTRUCTOR", "TA", "ADMIN"}:
            raise AssessmentAccessDeniedException("Chi giang vien moi duoc thuc hien thao tac nay.")

    async def _assert_enrolled(self, course_id: uuid.UUID, user: User, assignment: Assignment) -> str:
        role = await self._get_course_role(course_id, user)
        if role is None:
            raise AssessmentAccessDeniedException("Ban khong thuoc lop hoc phan nay.")
        if role == "STUDENT" and not assignment.is_published:
            raise AssessmentNotFoundException("Bai tap khong ton tai hoac chua duoc xuat ban.")
        return role

    async def create_group(
        self,
        assignment_id: uuid.UUID,
        leader: User,
        group_name: str,
        member_ids: Optional[List[uuid.UUID]] = None,
        topic_id: Optional[uuid.UUID] = None,
    ) -> StudentGroup:
        """Create a student group with leader and initial members."""
        assignment = await self._get_assignment(assignment_id)
        role = await self._assert_enrolled(assignment.course_id, leader, assignment)
        instructor_managed = role in {"INSTRUCTOR", "TA", "ADMIN"}
        if not instructor_managed and getattr(assignment, "group_formation_mode", "SELF_FORM") == "INSTRUCTOR_ASSIGN":
            raise AssessmentAccessDeniedException("Bai tap nay do giang vien phan nhom, sinh vien khong the tu tao nhom.")
        if member_ids and not instructor_managed:
            raise HTTPException(
                status_code=422,
                detail="Không thể thêm thành viên trực tiếp khi tạo nhóm; sinh viên cần gửi yêu cầu tham gia và chờ duyệt.",
            )
        now = datetime.now(timezone.utc)

        if not instructor_managed and assignment.group_formation_deadline and now > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()

        members_to_add = list(dict.fromkeys(([leader.id] if not instructor_managed else []) + list(member_ids or [])))
        if instructor_managed and not members_to_add:
            raise HTTPException(status_code=422, detail="Giảng viên cần chọn ít nhất một thành viên để phân nhóm.")
        if not members_to_add:
            members_to_add = [leader.id]
        if member_ids and instructor_managed:
            for mid in member_ids:
                if mid not in members_to_add:
                    members_to_add.append(mid)

        max_size = getattr(assignment, "group_max_size", None) or 5
        if max_size > 0 and len(members_to_add) > max_size:
            raise GroupFullException()

        # Verify all members are enrolled in the course and not already in another group (BR-ROSTER-01)
        for mid in members_to_add:
            enrolled_stmt = select(CourseEnrollment.id).where(
                CourseEnrollment.course_id == assignment.course_id,
                CourseEnrollment.user_id == mid,
                CourseEnrollment.enrollment_status == "ACTIVE",
            )
            if (await self.db.execute(enrolled_stmt)).scalar_one_or_none() is None:
                raise AssessmentAccessDeniedException("Sinh vien duoc them khong thuoc lop hoc phan nay.")
            existing_group_stmt = (
                select(GroupMember.id)
                .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
                .where(
                    StudentGroup.assignment_id == assignment_id,
                    GroupMember.student_id == mid,
                )
            )
            if (await self.db.execute(existing_group_stmt)).scalar_one_or_none() is not None:
                raise StudentAlreadyInGroupException()

        if not group_name:
            await self.db.scalar(select(Assignment.id).where(Assignment.id == assignment.id).with_for_update())

        join_code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
        group_count = 0
        if not group_name:
            group_count = await self.db.scalar(
                select(func.count(StudentGroup.id)).where(StudentGroup.assignment_id == assignment.id)
            ) or 0
        group = StudentGroup(
            assignment_id=assignment.id,
            group_name=(group_name or f"Nhóm {group_count + 1}").strip(),
            join_code=join_code,
            topic_id=None,
            leader_student_id=leader.id if not instructor_managed else members_to_add[0],
            is_finalized=False,
        )
        self.db.add(group)
        await self.db.flush()

        for mid in members_to_add:
            role = "LEADER" if mid == group.leader_student_id else "MEMBER"
            member = GroupMember(
                group_id=group.id,
                student_id=mid,
                role=role,
            )
            self.db.add(member)

        if topic_id:
            await self._reserve_topic(group, topic_id)

        if instructor_managed:
            self.db.add(GroupManagementAudit(
                group_id=group.id, actor_id=leader.id, action="GROUP_CREATED",
                details={"member_ids": [str(member_id) for member_id in members_to_add], "group_name": group.group_name},
            ))

        await self.db.commit()
        return await self.get_group(group.id)

    async def list_groups(self, assignment_id: uuid.UUID, user: Optional[User] = None) -> List[StudentGroup]:
        """List all groups for an assignment."""
        assignment = await self._get_assignment(assignment_id)
        if user is not None:
            await self._assert_enrolled(assignment.course_id, user, assignment)
        stmt = (
            select(StudentGroup)
            .options(
                selectinload(StudentGroup.members).selectinload(GroupMember.student),
                selectinload(StudentGroup.topic),
            )
            .where(StudentGroup.assignment_id == assignment_id, StudentGroup.is_archived.is_(False))
            .order_by(StudentGroup.created_at.asc())
        )
        res = await self.db.execute(stmt)
        return list(res.scalars().all())

    async def manage_group(self, group_id: uuid.UUID, actor: User, *, group_name=None, is_finalized=None):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        await self._assert_instructor(assignment.course_id, actor)
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group_id).with_for_update())
        changes = {}
        if group_name is not None:
            group.group_name = group_name.strip()
            changes["group_name"] = group.group_name
        if is_finalized is not None:
            group.is_finalized = is_finalized
            changes["is_finalized"] = is_finalized
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=actor.id, action="GROUP_UPDATED", details=changes))
        await self.db.commit()
        return await self.get_group(group.id)

    async def archive_group(self, group_id: uuid.UUID, actor: User):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        await self._assert_instructor(assignment.course_id, actor)
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group.id).with_for_update())
        group.is_archived = True
        group.is_finalized = True
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=actor.id, action="GROUP_ARCHIVED", details={}))
        await self.db.commit()
        return group

    async def add_group_member(self, group_id: uuid.UUID, student_id: uuid.UUID, actor: User):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        role = await self._get_course_role(assignment.course_id, actor)
        if actor.id != group.leader_student_id and role not in {"INSTRUCTOR", "TA", "ADMIN"}:
            raise AssessmentAccessDeniedException("Chỉ leader nhóm hoặc giảng viên được quản lý thành viên.")
        await self._add_member_locked(group, student_id, actor, assignment)
        await self.db.commit()
        return await self.get_group(group.id)

    async def _add_member_locked(self, group, student_id, actor, assignment):
        locked_group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group.id).with_for_update())
        if locked_group.is_archived or locked_group.is_finalized:
            raise HTTPException(status_code=409, detail="Nhóm đã khóa hoặc lưu trữ.")
        if assignment.group_max_size and await self.db.scalar(select(func.count(GroupMember.id)).where(GroupMember.group_id == group.id)) >= assignment.group_max_size:
            raise GroupFullException()
        enrollment = await self.db.scalar(select(CourseEnrollment.id).where(
            CourseEnrollment.course_id == assignment.course_id,
            CourseEnrollment.user_id == student_id,
            CourseEnrollment.contextual_role == "STUDENT",
            CourseEnrollment.enrollment_status == "ACTIVE",
        ))
        if not enrollment:
            raise AssessmentAccessDeniedException("Sinh viên không thuộc lớp học phần này.")
        existing = await self.db.scalar(select(GroupMember.id).join(StudentGroup).where(
            StudentGroup.assignment_id == assignment.id, GroupMember.student_id == student_id,
        ))
        if existing:
            raise StudentAlreadyInGroupException()
        self.db.add(GroupMember(group_id=group.id, student_id=student_id, role="MEMBER"))
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=actor.id, action="MEMBER_ADDED", details={"student_id": str(student_id)}))

    async def remove_group_member(self, group_id: uuid.UUID, student_id: uuid.UUID, actor: User):
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        group = await self.db.scalar(select(StudentGroup).where(StudentGroup.id == group.id).with_for_update())
        role = await self._get_course_role(assignment.course_id, actor)
        if actor.id != group.leader_student_id and role not in {"INSTRUCTOR", "TA", "ADMIN"}:
            raise AssessmentAccessDeniedException("Chỉ leader nhóm hoặc giảng viên được quản lý thành viên.")
        if group.is_finalized or group.is_archived:
            raise HTTPException(status_code=409, detail="Nhóm đã chốt hoặc lưu trữ, không thể thay đổi thành viên.")
        if student_id == group.leader_student_id:
            raise HTTPException(status_code=409, detail="Cần chuyển leader trước khi xóa thành viên đang giữ vai trò leader.")
        membership = await self.db.scalar(select(GroupMember).where(GroupMember.group_id == group.id, GroupMember.student_id == student_id).with_for_update())
        if not membership:
            raise HTTPException(status_code=404, detail="Sinh viên không nằm trong nhóm.")
        await self.db.delete(membership)
        self.db.add(GroupManagementAudit(group_id=group.id, actor_id=actor.id, action="MEMBER_REMOVED", details={"student_id": str(student_id)}))
        await self.db.commit()
        return await self.get_group(group.id)

    async def _get_assignment(self, assignment_id: uuid.UUID) -> Assignment:
        stmt = select(Assignment).where(Assignment.id == assignment_id)
        res = await self.db.execute(stmt)
        assignment = res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))
        return assignment
