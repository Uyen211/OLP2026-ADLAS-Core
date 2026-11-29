# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Group formation, topic selection, and orphan student assignment service (TV3)."""

from datetime import datetime, timezone
import secrets
from typing import List, Optional
import uuid
from fastapi import HTTPException
from sqlalchemy import func, select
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
    ProjectTopic,
    StudentGroup,
)
from app.modules.course.models import CourseEnrollment
from app.modules.system.models import User
from app.modules.system.models import UserNotification


class GroupService:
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
        await self._assert_enrolled(assignment.course_id, leader, assignment)
        if member_ids:
            raise HTTPException(
                status_code=422,
                detail="Không thể thêm thành viên trực tiếp khi tạo nhóm; sinh viên cần gửi yêu cầu tham gia và chờ duyệt.",
            )
        now = datetime.now(timezone.utc)

        if assignment.group_formation_deadline and now > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()

        members_to_add = [leader.id]
        if member_ids:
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

        join_code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
        group = StudentGroup(
            assignment_id=assignment.id,
            group_name=group_name,
            join_code=join_code,
            topic_id=None,
            leader_student_id=leader.id,
            is_finalized=False,
        )
        self.db.add(group)
        await self.db.flush()

        for mid in members_to_add:
            role = "LEADER" if mid == leader.id else "MEMBER"
            member = GroupMember(
                group_id=group.id,
                student_id=mid,
                role=role,
            )
            self.db.add(member)

        if topic_id:
            await self._reserve_topic(group, topic_id)

        await self.db.commit()
        return await self.get_group(group.id)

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
        await self._assert_enrolled(assignment.course_id, user, assignment)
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
        if group.is_finalized:
            raise HTTPException(status_code=409, detail="Nhóm đã chốt danh sách, không nhận yêu cầu tham gia.")

        # BR-ROSTER-01: A student cannot be in more than 1 group for the same assignment
        check_stmt = (
            select(GroupMember)
            .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
            .where(
                StudentGroup.assignment_id == assignment_id,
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
                GroupMember.student_id == user.id,
            )
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def join_group_by_id(self, group_id: uuid.UUID, user: User) -> GroupJoinRequest:
        """Request membership in an existing group; no roster change before approval."""
        group = await self.get_group(group_id)
        assignment = await self._get_assignment(group.assignment_id)
        await self._assert_enrolled(assignment.course_id, user, assignment)
        now = datetime.now(timezone.utc)

        if assignment.group_formation_deadline and now > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()

        if group.is_finalized:
            raise HTTPException(status_code=409, detail="Nhóm đã chốt danh sách, không nhận yêu cầu tham gia.")

        check_stmt = (
            select(GroupMember)
            .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
            .where(
                StudentGroup.assignment_id == assignment.id,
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
        self.db.add(UserNotification(
            recipient_id=group.leader_student_id,
            course_id=(await self._get_assignment(group.assignment_id)).course_id,
            event_type="GROUP_JOIN_REQUESTED",
            title="Yêu cầu tham gia nhóm",
            body=f"{user.full_name} muốn tham gia nhóm {group.group_name}.",
            target_type="GROUP_JOIN_REQUEST",
            target_id=request.id,
            target_url=f"/assignments/{group.assignment_id}/groups",
            dedupe_key=f"group-join:{request.id}:leader",
            payload={"group_id": str(group.id), "requester_id": str(user.id)},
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

    async def decide_group_join_request(
        self, request_id: uuid.UUID, actor: User, approved: bool, note: Optional[str] = None,
    ) -> GroupJoinRequest:
        request = await self.db.scalar(select(GroupJoinRequest).where(GroupJoinRequest.id == request_id).with_for_update())
        if request is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu tham gia nhóm.")
        group = await self.get_group(request.group_id)
        if actor.id != group.leader_student_id:
            raise AssessmentAccessDeniedException("Chi truong nhom moi duoc duyet yeu cau.")
        if request.status != "PENDING":
            raise HTTPException(status_code=409, detail="Yêu cầu này đã được xử lý.")
        assignment = await self._get_assignment(group.assignment_id)
        if assignment.group_formation_deadline and datetime.now(timezone.utc) > assignment.group_formation_deadline:
            raise GroupFormationDeadlinePassedException()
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
            body=f"Yêu cầu tham gia nhóm {group.group_name} đã {'được chấp nhận' if approved else 'bị từ chối'}.{(' ' + note) if note else ''}",
            target_type="GROUP",
            target_id=group.id,
            target_url=f"/assignments/{assignment.id}/groups",
            dedupe_key=f"group-join:{request.id}:decision",
            payload={"request_id": str(request.id), "status": request.status},
        ))
        await self.db.commit()
        await self.db.refresh(request)
        return request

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
            .where(StudentGroup.assignment_id == assignment_id)
            .order_by(StudentGroup.created_at.asc())
        )
        res = await self.db.execute(stmt)
        return list(res.scalars().all())

    async def auto_assign_orphan_students(
        self,
        assignment_id: uuid.UUID,
        instructor: User,
    ) -> List[StudentGroup]:
        """Auto-group remaining students and assign available topics after deadline."""
        assignment = await self._get_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, instructor)

        enrollments_stmt = (
            select(CourseEnrollment.user_id)
            .where(
                CourseEnrollment.course_id == assignment.course_id,
                CourseEnrollment.contextual_role == "STUDENT",
                CourseEnrollment.enrollment_status == "ACTIVE",
            )
        )
        all_enrolled_res = await self.db.execute(enrollments_stmt)
        all_student_ids = set(all_enrolled_res.scalars().all())

        grouped_stmt = (
            select(GroupMember.student_id)
            .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
            .where(StudentGroup.assignment_id == assignment_id)
        )
        grouped_res = await self.db.execute(grouped_stmt)
        grouped_student_ids = set(grouped_res.scalars().all())

        orphan_ids = list(all_student_ids - grouped_student_ids)
        if not orphan_ids:
            return []

        target_size = assignment.group_max_size if assignment.group_max_size > 1 else 3
        chunks = [orphan_ids[i:i + target_size] for i in range(0, len(orphan_ids), target_size)]

        topics_stmt = (
            select(ProjectTopic)
            .where(
                ProjectTopic.assignment_id == assignment_id,
                ProjectTopic.is_active.is_(True),
                ProjectTopic.current_groups_count < ProjectTopic.max_groups,
            )
            .order_by(ProjectTopic.topic_code.asc())
            .with_for_update()
        )
        topics_res = await self.db.execute(topics_stmt)
        available_topics = list(topics_res.scalars().all())

        new_groups: List[StudentGroup] = []
        topic_idx = 0

        existing_count_stmt = select(func.count(StudentGroup.id)).where(StudentGroup.assignment_id == assignment_id)
        cnt_res = await self.db.execute(existing_count_stmt)
        base_count = cnt_res.scalar() or 0

        for idx, chunk in enumerate(chunks, start=1):
            leader_id = chunk[0]
            group_name = f"Auto-Group {base_count + idx}"
            assigned_topic = None
            if topic_idx < len(available_topics):
                candidate_topic = available_topics[topic_idx]
                if candidate_topic.current_groups_count < candidate_topic.max_groups:
                    candidate_topic.current_groups_count += 1
                    assigned_topic = candidate_topic.id
                    if candidate_topic.current_groups_count >= candidate_topic.max_groups:
                        topic_idx += 1

            new_group = StudentGroup(
                assignment_id=assignment.id,
                group_name=group_name,
                topic_id=assigned_topic,
                leader_student_id=leader_id,
                is_finalized=True,
            )
            self.db.add(new_group)
            await self.db.flush()

            for student_id in chunk:
                role = "LEADER" if student_id == leader_id else "MEMBER"
                gm = GroupMember(
                    group_id=new_group.id,
                    student_id=student_id,
                    role=role,
                )
                self.db.add(gm)

            new_groups.append(new_group)

        await self.db.commit()
        return [await self.get_group(g.id) for g in new_groups]

    async def _get_assignment(self, assignment_id: uuid.UUID) -> Assignment:
        stmt = select(Assignment).where(Assignment.id == assignment_id)
        res = await self.db.execute(stmt)
        assignment = res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))
        return assignment
