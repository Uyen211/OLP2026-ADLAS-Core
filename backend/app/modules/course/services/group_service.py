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

"""Business logic services for Course, Learning Objectives, Roster, and Groups."""

from collections import defaultdict, deque
from datetime import datetime, timezone
from html import escape
from html.parser import HTMLParser
from typing import Deque, Dict, List, Optional, Tuple
import uuid
import hashlib
import hmac
from datetime import timedelta
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import (
    BloomLevel,
    ContextualRole,
    CourseStatus,
    EnrollmentStatus,
    GroupingMode,
)
from app.modules.course.exceptions import (
    CourseForbiddenException,
    CourseNotFoundException,
    CourseValidationException,
    DuplicateResourceException,
    InvalidCourseStateException,
    JoinCodeInvalidException,
    JoinCodeRateLimitException,
    LoInUseException,
    RosterDuplicateException,
)
from app.modules.course.grouping import (
    partition_students_random,
    validate_group_set_members,
)
from app.modules.course.join_code import (
    generate_join_code,
    is_valid_join_code,
    normalize_join_code,
)
from app.modules.course.lifecycle import (
    assert_mutable,
    assert_transition,
    sync_enrollment_open,
)
from app.modules.course.lo_references import (
    LoReferenceRegistry,
    lo_reference_registry,
)
from app.modules.course.models import (
    Course,
    CourseEnrollment,
    LearningObjective,
)
from app.modules.course.repository import CourseRepository
from app.modules.course.roster_ingestion import build_roster_export_xlsx, parse_roster_bytes
from app.core.config import settings
from app.modules.course.schemas import (
    CourseCloneRequest,
    CourseCreate,
    CourseDetail,
    CourseSummary,
    GroupItemResponse,
    GroupMemberResponse,
    GroupPartitionPreviewRequest,
    GroupSetResponse,
    GroupSetSaveRequest,
    JoinCodeResponse,
    LOCreate,
    LOResponse,
    LOUpdate,
    RosterImportResult,
    RosterItemResponse,
    RosterPageResponse,
    RosterPreviewResponse,
    RosterPreviewRow,
    RosterRowError,
    RosterStudentCreate,
    SyllabusImportTemplateResponse,
    SyllabusUpdate,
)
from app.modules.identity.public_api import (
    IdentityPublicService,
    StudentAccountInput,
)
from app.modules.system.models import User
from app.modules.course.services.course_core_service import CourseService
from app.modules.course.services.course_helpers import JoinCodeRateLimiter, _to_course_detail, _to_course_summary, _to_lo_response, sanitize_syllabus_html

class GroupService:
    """Project group partitioning and manual/self-signup group management."""

    def __init__(self, db: AsyncSession, repo: Optional[CourseRepository] = None):
        self.db = db
        self.repo = repo or CourseRepository(db)
        self.course_svc = CourseService(db, self.repo)

    async def list_group_sets(self, course_id: uuid.UUID, actor: User) -> List[GroupSetResponse]:
        await self.course_svc._assert_member(course_id, actor)
        rows = await self.repo.list_groups_with_members(course_id)
        by_set: Dict[str, List[GroupItemResponse]] = defaultdict(list)
        for group, members in rows:
            by_set[group.group_set_name].append(
                GroupItemResponse(
                    id=group.id,
                    name=group.name,
                    members=[
                        GroupMemberResponse(
                            user_id=u.id,
                            user_code=u.user_code,
                            full_name=u.full_name,
                            email=u.email,
                        )
                        for u in members
                    ],
                )
            )
        return [
            GroupSetResponse(group_set_name=set_name, groups=groups)
            for set_name, groups in by_set.items()
        ]

    async def preview_partition(
        self,
        course_id: uuid.UUID,
        payload: GroupPartitionPreviewRequest,
        actor: User,
    ) -> GroupSetResponse:
        await self.course_svc._assert_instructor(course_id, actor)
        students = await self.repo.list_all_active_students(course_id)
        by_id = {u.id: u for u in students}

        if payload.mode == GroupingMode.RANDOM:
            partitioned = partition_students_random(
                student_ids=[u.id for u in students],
                group_size=payload.group_size,
            )
            groups = [
                GroupItemResponse(
                    id=None,
                    name=group_name,
                    members=[
                        GroupMemberResponse(
                            user_id=uid,
                            user_code=by_id[uid].user_code,
                            full_name=by_id[uid].full_name,
                            email=by_id[uid].email,
                        )
                        for uid in member_ids
                    ],
                )
                for group_name, member_ids in partitioned
            ]
        else:
            num_groups = max(1, (len(students) + payload.group_size - 1) // payload.group_size)
            groups = [
                GroupItemResponse(id=None, name=f"Nhom {i + 1}", members=[])
                for i in range(num_groups)
            ]

        return GroupSetResponse(
            group_set_name=payload.group_set_name.strip(),
            groups=groups,
        )

    async def save_group_set(
        self,
        course_id: uuid.UUID,
        group_set_name: str,
        payload: GroupSetSaveRequest,
        actor: User,
    ) -> GroupSetResponse:
        course = await self.course_svc._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        students = await self.repo.list_all_active_students(course_id)
        active_ids = {u.id for u in students}

        pairs = [(item.name, item.member_ids) for item in payload.groups]
        validate_group_set_members(pairs, active_ids)

        clean_set_name = group_set_name.strip()
        if not clean_set_name:
            raise CourseValidationException("Ten bo nhom khong duoc de trong.", field="group_set_name")

        await self.course_svc._assert_roster_unlocked(course_id)
        await self.repo.replace_group_set(course_id, clean_set_name, pairs)
        all_sets = await self.list_group_sets(course_id, actor)
        for item in all_sets:
            if item.group_set_name == clean_set_name:
                return item
        return GroupSetResponse(group_set_name=clean_set_name, groups=[])

    async def student_join_group(
        self,
        course_id: uuid.UUID,
        group_id: uuid.UUID,
        actor: User,
    ) -> None:
        course, role = await self.course_svc._assert_member(course_id, actor)
        await self.course_svc._assert_roster_unlocked(course_id)
        assert_mutable(CourseStatus(course.status))
        if role != ContextualRole.STUDENT.value:
            raise CourseForbiddenException("Chi sinh vien trong lop moi co the tu tham gia nhom.")

        group = await self.repo.get_group_by_id(course_id, group_id)
        if group is None:
            raise CourseNotFoundException("Khong tim thay nhom do an yeu cau.")

        if await self.repo.user_in_group_set(course_id, group.group_set_name, actor.id):
            raise DuplicateResourceException(
                detail="Ban da tham gia mot nhom khac trong cung bo nhom nay."
            )

        await self.repo.add_group_member(group.id, actor.id)
