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
from app.modules.course.services.course_helpers import JoinCodeRateLimiter, _to_course_detail, _to_course_summary, _to_lo_response, sanitize_syllabus_html

class RosterImportMixin:
    async def preview_roster_file(
        self,
        course_id: uuid.UUID,
        filename: str,
        content: bytes,
        actor: User,
    ) -> RosterPreviewResponse:
        await self.course_svc._assert_instructor(course_id, actor)
        active_students = await self.repo.list_all_active_students(course_id)
        existing_emails = {u.email.lower() for u in active_students}
        existing_codes = {u.user_code.upper() for u in active_students if u.user_code}

        parsed = parse_roster_bytes(
            filename=filename,
            content=content,
            existing_course_emails=existing_emails,
            existing_course_codes=existing_codes,
        )
        return RosterPreviewResponse(
            total_rows=parsed.total_rows,
            valid_count=parsed.valid_count,
            duplicate_count=parsed.duplicate_count,
            error_count=parsed.error_count,
            preview_rows=[
                RosterPreviewRow(
                    row_number=r.row_number,
                    user_code=r.user_code,
                    full_name=r.full_name,
                    email=r.email,
                    status=r.status,
                    reason=r.reason,
                )
                for r in parsed.preview_rows
            ],
            errors=[RosterRowError(row_number=rn, reason=msg) for rn, msg in parsed.errors],
        )

    async def confirm_roster_file(
        self,
        course_id: uuid.UUID,
        filename: str,
        content: bytes,
        send_notification: bool,
        actor: User,
    ) -> RosterImportResult:
        course = await self.course_svc._assert_instructor(course_id, actor)
        await self.course_svc._assert_roster_unlocked(course_id)
        assert_mutable(CourseStatus(course.status))
        if course.is_template:
            raise InvalidCourseStateException("Khong the nhap danh sach sinh vien vao mon hoc mau.")

        active_students = await self.repo.list_all_active_students(course_id)
        existing_emails = {u.email.lower() for u in active_students}
        existing_codes = {u.user_code.upper() for u in active_students if u.user_code}

        parsed = parse_roster_bytes(
            filename=filename,
            content=content,
            existing_course_emails=existing_emails,
            existing_course_codes=existing_codes,
        )

        provisioned = await self.identity_public.get_or_create_students(
            [
                StudentAccountInput(
                    user_code=r.user_code,
                    full_name=r.full_name,
                    email=r.email,
                )
                for r in parsed.valid_rows
            ]
        )
        user_ids = [item.user_id for item in provisioned]
        created_user_ids = [str(item.user_id) for item in provisioned if item.created]

        added = await self.repo.bulk_insert_student_enrollments(course_id, user_ids)
        skipped_duplicates = parsed.duplicate_count + max(0, len(user_ids) - added)

        if send_notification and created_user_ids:
            await self.repo.enqueue_outbox_event(
                event_type="course.roster_imported",
                aggregate_type="COURSE",
                aggregate_id=course_id,
                payload={
                    "course_id": str(course_id),
                    "course_code": course.course_code,
                    "created_user_ids": created_user_ids,
                    "notify": True,
                },
            )

        return RosterImportResult(
            added=added,
            skipped_duplicates=skipped_duplicates,
            created_accounts=len(created_user_ids),
            errors=[RosterRowError(row_number=rn, reason=msg) for rn, msg in parsed.errors],
        )
