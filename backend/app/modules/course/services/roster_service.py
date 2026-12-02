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
from app.modules.course.services.course_helpers import (
    JoinCodeRateLimiter,
    _to_course_detail,
    _to_course_summary,
    _to_lo_response,
    default_join_rate_limiter,
    sanitize_syllabus_html,
)

from app.modules.course.services.roster_import_service import RosterImportMixin


class RosterService(RosterImportMixin):
    """Join Code lifecycle, student self-enrollment, and Excel/CSV roster ingestion."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[CourseRepository] = None,
        identity_public: Optional[IdentityPublicService] = None,
        join_limiter: Optional[JoinCodeRateLimiter] = None,
    ):
        self.db = db
        self.repo = repo or CourseRepository(db)
        self.course_svc = CourseService(db, self.repo)
        self.identity_public = identity_public or IdentityPublicService(db)
        self.join_limiter = join_limiter or default_join_rate_limiter

    async def get_join_code(self, course_id: uuid.UUID, actor: User) -> JoinCodeResponse:
        course = await self.course_svc._assert_instructor(course_id, actor)
        if course.join_code and not course.join_code_hash:
            course.join_code_hash = self._join_digest(course.join_code)
            course.join_code_expires_at = datetime.now(timezone.utc) + timedelta(days=90)
            await self.db.flush()
        return JoinCodeResponse(
            join_code=course.join_code,
            is_enrollment_open=course.is_enrollment_open,
        )

    async def regenerate_join_code(self, course_id: uuid.UUID, actor: User) -> JoinCodeResponse:
        course = await self.course_svc._assert_instructor(course_id, actor)
        await self.course_svc._assert_roster_unlocked(course_id)
        assert_mutable(CourseStatus(course.status))
        if course.is_template:
            raise InvalidCourseStateException("Mon hoc mau khong ho tro cap ma vao lop.")

        course.join_code = await self.course_svc._generate_unique_join_code()
        course.join_code_hash = self._join_digest(course.join_code)
        course.join_code_expires_at = datetime.now(timezone.utc) + timedelta(days=90)
        course.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        return JoinCodeResponse(
            join_code=course.join_code,
            is_enrollment_open=course.is_enrollment_open,
        )

    async def update_join_code_settings(
        self,
        course_id: uuid.UUID,
        is_enrollment_open: bool,
        actor: User,
    ) -> CourseDetail:
        course = await self.course_svc._assert_instructor(course_id, actor)
        await self.course_svc._assert_roster_unlocked(course_id)
        current_status = CourseStatus(course.status)
        assert_mutable(current_status)
        if course.is_template:
            raise InvalidCourseStateException("Mon hoc mau khong ho tro tu ghi danh.")

        course.is_enrollment_open = is_enrollment_open
        if current_status == CourseStatus.PUBLISHED and not is_enrollment_open:
            course.status = CourseStatus.ENROLLMENT_CLOSED.value
        elif current_status == CourseStatus.ENROLLMENT_CLOSED and is_enrollment_open:
            course.status = CourseStatus.PUBLISHED.value
        course.updated_at = datetime.now(timezone.utc)
        await self.db.flush()

        los = await self.repo.list_los(course.id)
        student_counts, _ = await self.repo.count_course_metrics([course.id])
        return _to_course_detail(
            course,
            los=los,
            my_role=ContextualRole.INSTRUCTOR.value,
            student_count=student_counts.get(course.id, 0),
        )

    async def join_by_code(self, raw_code: str, actor: User) -> CourseSummary:
        """Student self-enrollment via 6-character join code (BR-ROSTER-02)."""
        self.join_limiter.check_and_record(str(actor.id))

        code = normalize_join_code(raw_code)
        if not is_valid_join_code(code):
            raise JoinCodeInvalidException(
                detail="Ma tham gia lop khong ton tai hoac khong dung dinh dang.",
                status_code=404,
            )

        digest = self._join_digest(code)
        course = await self.repo.get_course_by_join_code(code, join_code_hash=digest)
        if course is not None and getattr(course, "join_code_hash", None) is None:
            course.join_code_hash = digest
            course.join_code_expires_at = datetime.now(timezone.utc) + timedelta(days=90)
        if course is None:
            raise JoinCodeInvalidException(
                detail="Ma tham gia lop khong ton tai trong he thong.",
                status_code=404,
            )

        if course.is_template or not course.is_enrollment_open:
            raise JoinCodeInvalidException(
                detail="Lop hoc hien da dong cong tu ghi danh bang ma.",
                status_code=403,
            )
        if course.status != CourseStatus.PUBLISHED.value:
            raise JoinCodeInvalidException(
                detail="Mon hoc dang o che do Nhap (chua xuat ban). Vui long bao Giang vien xuat ban mon hoc truoc khi tham gia.",
                status_code=403,
            )

        if course.join_code_expires_at and course.join_code_expires_at <= datetime.now(timezone.utc):
            raise JoinCodeInvalidException(detail="Ma vao lop da het han.", status_code=403)

        existing = await self.repo.get_enrollment(course.id, actor.id)
        if existing is not None:
            if existing.enrollment_status == EnrollmentStatus.DROPPED.value:
                await self.course_svc._assert_roster_unlocked(course.id)
                existing.enrollment_status = EnrollmentStatus.ACTIVE.value
                await self.db.flush()
            my_role = existing.contextual_role
        else:
            await self.course_svc._assert_roster_unlocked(course.id)
            await self.repo.create_enrollment(
                CourseEnrollment(
                    course_id=course.id,
                    user_id=actor.id,
                    contextual_role=ContextualRole.STUDENT.value,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                )
            )
            my_role = ContextualRole.STUDENT.value

        student_counts, lo_counts = await self.repo.count_course_metrics([course.id])
        return _to_course_summary(
            course,
            my_role=my_role,
            student_count=student_counts.get(course.id, 0),
            lo_count=lo_counts.get(course.id, 0),
        )

    @staticmethod
    def _join_digest(code: str) -> str:
        return hmac.new(settings.SECRET_KEY.encode(), code.encode(), hashlib.sha256).hexdigest()

    async def list_roster(
        self,
        course_id: uuid.UUID,
        actor: User,
        search_query: Optional[str] = None,
        page: int = 1,
        page_size: int = 50,
    ) -> RosterPageResponse:
        await self.course_svc._assert_instructor(course_id, actor)
        rows, total = await self.repo.list_active_students_with_users(
            course_id=course_id,
            search_query=search_query,
            page=page,
            page_size=page_size,
        )
        user_ids = [user.id for _, user in rows]
        group_names = await self.repo.get_student_group_names(course_id, user_ids)

        items = [
            RosterItemResponse(
                user_id=user.id,
                user_code=user.user_code,
                full_name=user.full_name,
                email=user.email,
                group_name=group_names.get(user.id),
                status=EnrollmentStatus(enrollment.enrollment_status),
                enrolled_at=enrollment.enrolled_at,
            )
            for enrollment, user in rows
        ]
        return RosterPageResponse(total=total, page=page, page_size=page_size, items=items)

    async def export_roster_xlsx(self, course_id: uuid.UUID, actor: User) -> Tuple[bytes, str]:
        """Export full course roster to .xlsx with formula injection protection (T2-P-M1-03)."""
        course = await self.course_svc._assert_instructor(course_id, actor)
        rows, _ = await self.repo.list_active_students_with_users(
            course_id=course_id,
            page=1,
            page_size=10000,
        )
        data = [
            {
                "user_code": user.user_code or "",
                "full_name": user.full_name or "",
                "email": user.email,
                "role": enrollment.contextual_role,
                "status": enrollment.enrollment_status,
                "enrolled_at": enrollment.enrolled_at.strftime("%Y-%m-%d %H:%M:%S") if enrollment.enrolled_at else "",
            }
            for enrollment, user in rows
        ]
        content = build_roster_export_xlsx(course.course_code, course.name, data)
        filename = f"danh-sach-lop-{course.course_code}.xlsx"
        return content, filename

    async def add_single_student(
        self,
        course_id: uuid.UUID,
        payload: RosterStudentCreate,
        actor: User,
    ) -> RosterItemResponse:
        course = await self.course_svc._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))
        if course.is_template:
            raise InvalidCourseStateException("Khong the them sinh vien vao mon hoc mau.")

        provisioned = await self.identity_public.get_or_create_students(
            [
                StudentAccountInput(
                    user_code=payload.user_code,
                    full_name=payload.full_name,
                    email=payload.email,
                )
            ]
        )
        student = provisioned[0]
        existing = await self.repo.get_enrollment(course_id, student.user_id)
        if existing is not None:
            if existing.enrollment_status == EnrollmentStatus.ACTIVE.value:
                raise RosterDuplicateException()
            existing.enrollment_status = EnrollmentStatus.ACTIVE.value
            existing.contextual_role = ContextualRole.STUDENT.value
            await self.db.flush()
            enrolled_at = existing.enrolled_at
        else:
            enrollment = await self.repo.create_enrollment(
                CourseEnrollment(
                    course_id=course_id,
                    user_id=student.user_id,
                    contextual_role=ContextualRole.STUDENT.value,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                )
            )
            enrolled_at = enrollment.enrolled_at

        return RosterItemResponse(
            user_id=student.user_id,
            user_code=student.user_code,
            full_name=student.full_name,
            email=student.email,
            group_name=None,
            status=EnrollmentStatus.ACTIVE,
            enrolled_at=enrolled_at,
        )

    async def remove_student(
        self,
        course_id: uuid.UUID,
        student_user_id: uuid.UUID,
        actor: User,
    ) -> None:
        course = await self.course_svc._assert_instructor(course_id, actor)
        await self.course_svc._assert_roster_unlocked(course_id)
        assert_mutable(CourseStatus(course.status))

        enrollment = await self.repo.get_enrollment(course_id, student_user_id)
        if enrollment is None:
            raise CourseNotFoundException("Sinh vien khong co trong danh sach lop.")
        await self.repo.update_enrollment_status(
            course_id,
            student_user_id,
            EnrollmentStatus.DROPPED,
        )
