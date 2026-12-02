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
from app.core.config import settings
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

class LearningObjectiveService:
    """Learning Objective CRUD and BR-LO-01 deletion guard."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[CourseRepository] = None,
        ref_registry: Optional[LoReferenceRegistry] = None,
    ):
        self.db = db
        self.repo = repo or CourseRepository(db)
        self.course_svc = CourseService(db, self.repo)
        self.ref_registry = ref_registry or lo_reference_registry

    async def list_los(self, course_id: uuid.UUID, actor: User) -> List[LOResponse]:
        await self.course_svc._assert_member(course_id, actor)
        los = await self.repo.list_los(course_id)
        return [_to_lo_response(lo) for lo in los]

    async def create_lo(
        self,
        course_id: uuid.UUID,
        payload: LOCreate,
        actor: User,
    ) -> LOResponse:
        course = await self.course_svc._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        existing = await self.repo.list_los(course_id)
        next_order = max((lo.order_index for lo in existing), default=0) + 1
        lo = LearningObjective(
            course_id=course_id,
            code=payload.code,
            description=payload.description.strip(),
            detail_description=(
                payload.detail_description.strip()
                if payload.detail_description and payload.detail_description.strip()
                else None
            ),
            weight_percent=payload.weight_percent,
            bloom_level=payload.bloom_level.value,
            order_index=next_order,
        )
        try:
            await self.repo.create_lo(lo)
        except IntegrityError as exc:
            raise DuplicateResourceException(
                detail=f"Ma chuan dau ra '{payload.code}' da ton tai trong mon hoc.",
                field="code",
            ) from exc
        return _to_lo_response(lo)

    async def update_lo(
        self,
        course_id: uuid.UUID,
        lo_id: uuid.UUID,
        payload: LOUpdate,
        actor: User,
    ) -> LOResponse:
        course = await self.course_svc._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        lo = await self.repo.get_lo_by_id(course_id, lo_id)
        if lo is None:
            raise CourseNotFoundException("Khong tim thay chuan dau ra yeu cau.")

        if payload.code is not None:
            lo.code = payload.code
        if payload.description is not None:
            lo.description = payload.description.strip()
        if payload.detail_description is not None:
            cleaned_detail = payload.detail_description.strip()
            lo.detail_description = cleaned_detail or None
        if payload.weight_percent is not None:
            lo.weight_percent = payload.weight_percent
        if payload.bloom_level is not None:
            lo.bloom_level = payload.bloom_level.value
        lo.updated_at = datetime.now(timezone.utc)

        try:
            await self.db.flush()
        except IntegrityError as exc:
            raise DuplicateResourceException(
                detail=f"Ma chuan dau ra '{payload.code}' da ton tai trong mon hoc.",
                field="code",
            ) from exc
        return _to_lo_response(lo)

    async def delete_lo(self, course_id: uuid.UUID, lo_id: uuid.UUID, actor: User) -> None:
        course = await self.course_svc._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        lo = await self.repo.get_lo_by_id(course_id, lo_id)
        if lo is None:
            raise CourseNotFoundException("Khong tim thay chuan dau ra yeu cau.")

        if await self.ref_registry.is_lo_referenced(self.db, lo.id):
            raise LoInUseException(lo_code=lo.code)

        await self.repo.delete_lo(lo)

    async def reorder_los(
        self,
        course_id: uuid.UUID,
        ordered_ids: List[uuid.UUID],
        actor: User,
    ) -> None:
        course = await self.course_svc._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        los = await self.repo.list_los(course_id)
        by_id = {lo.id: lo for lo in los}
        now = datetime.now(timezone.utc)
        for idx, lo_id in enumerate(ordered_ids, start=1):
            if lo_id in by_id:
                by_id[lo_id].order_index = idx
                by_id[lo_id].updated_at = now
        await self.db.flush()
