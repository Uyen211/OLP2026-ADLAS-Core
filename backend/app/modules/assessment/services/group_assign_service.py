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


class GroupAssignMixin:
    async def list_assignment_students(self, assignment_id: uuid.UUID, actor: User):
        assignment = await self._get_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, actor)
        result = await self.db.execute(
            select(User.id, User.full_name, User.email)
            .join(CourseEnrollment, CourseEnrollment.user_id == User.id)
            .where(
                CourseEnrollment.course_id == assignment.course_id,
                CourseEnrollment.contextual_role == "STUDENT",
                CourseEnrollment.enrollment_status == "ACTIVE",
            )
            .order_by(User.full_name.asc())
        )
        rows = result.all()
        grouped = set((await self.db.scalars(
            select(GroupMember.student_id)
            .join(StudentGroup, StudentGroup.id == GroupMember.group_id)
            .where(StudentGroup.assignment_id == assignment_id, StudentGroup.is_archived.is_(False))
        )).all())
        return [
            {"id": row.id, "full_name": row.full_name, "email": row.email, "is_grouped": row.id in grouped}
            for row in rows
        ]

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
