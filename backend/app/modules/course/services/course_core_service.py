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
from app.modules.course.models import (
    Course,
    CourseEnrollment,
    LearningObjective,
)
from app.modules.course.repository import CourseRepository
from app.core.config import settings
from app.modules.course.schemas import (
    CourseCloneRequest,
    CourseCreate,
    CourseDetail,
    CourseSummary,
    SyllabusImportTemplateResponse,
    SyllabusUpdate,
)
from app.modules.system.models import User
from app.modules.course.services.course_helpers import JoinCodeRateLimiter, _to_course_detail, _to_course_summary, _to_lo_response, sanitize_syllabus_html

class CourseService:
    """Course lifecycle, syllabus management, and BR-03 clean template cloning."""

    def __init__(self, db: AsyncSession, repo: Optional[CourseRepository] = None):
        self.db = db
        self.repo = repo or CourseRepository(db)

    async def _assert_roster_unlocked(self, course_id: uuid.UUID) -> None:
        """Final Gradebook seal makes course enrollment membership read-only."""
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        from app.modules.gradebook.public_api import GradebookPublicService
        if (await GradebookPublicService(self.db).get_lock_status(course_id)).is_locked:
            raise InvalidCourseStateException("Sổ điểm đã niêm phong; không thể thay đổi danh sách sinh viên.")

    async def _generate_unique_join_code(self, max_retries: int = 10) -> str:
        for _ in range(max_retries):
            candidate = generate_join_code()
            if not await self.repo.join_code_exists(candidate):
                return candidate
        raise InvalidCourseStateException("Khong the sinh ma vao lop duy nhat, vui long thu lai.")

    async def _assert_can_create_course(self, actor: User) -> None:
        """System ADMIN, registered TEACHER, or active INSTRUCTOR in at least one course."""
        if actor.system_role.upper() in ("ADMIN", "TEACHER"):
            return
        if await self.repo.is_user_instructor_anywhere(actor.id):
            return
        raise CourseForbiddenException(
            "Chi giang vien hoac quan tri vien moi co quyen tao mon hoc moi."
        )

    async def _assert_instructor(self, course_id: uuid.UUID, actor: User) -> Course:
        course = await self.repo.get_course_by_id(course_id)
        if course is None:
            raise CourseNotFoundException()
        if actor.system_role.upper() == "ADMIN":
            return course
        enrollment = await self.repo.get_enrollment(course_id, actor.id)
        if (
            enrollment is None
            or enrollment.enrollment_status != EnrollmentStatus.ACTIVE.value
            or enrollment.contextual_role != ContextualRole.INSTRUCTOR.value
        ):
            raise CourseForbiddenException()
        return course

    async def _assert_member(self, course_id: uuid.UUID, actor: User) -> Tuple[Course, Optional[str]]:
        course = await self.repo.get_course_by_id(course_id)
        if course is None:
            raise CourseNotFoundException()
        if actor.system_role.upper() == "ADMIN":
            return course, ContextualRole.INSTRUCTOR.value
        enrollment = await self.repo.get_enrollment(course_id, actor.id)
        if enrollment is None or enrollment.enrollment_status != EnrollmentStatus.ACTIVE.value:
            raise CourseForbiddenException()
        return course, enrollment.contextual_role

    async def list_courses(
        self,
        actor: User,
        role_filter: Optional[str] = None,
        status_filter: Optional[str] = None,
        search_query: Optional[str] = None,
    ) -> List[CourseSummary]:
        rows = await self.repo.list_courses_for_user(
            user_id=actor.id,
            is_admin=actor.system_role.upper() == "ADMIN",
            role_filter=role_filter,
            status_filter=status_filter,
            search_query=search_query,
        )
        course_ids = [course.id for course, _ in rows]
        student_counts, lo_counts = await self.repo.count_course_metrics(course_ids)
        return [
            _to_course_summary(
                course,
                my_role=role or (ContextualRole.INSTRUCTOR.value if actor.system_role.upper() == "ADMIN" else None),
                student_count=student_counts.get(course.id, 0),
                lo_count=lo_counts.get(course.id, 0),
            )
            for course, role in rows
        ]

    async def create_course(self, payload: CourseCreate, actor: User) -> CourseDetail:
        await self._assert_can_create_course(actor)
        join_code = None if payload.is_template else await self._generate_unique_join_code()
        course = Course(
            course_code=payload.course_code,
            section_code=payload.section_code,
            name=payload.name,
            semester=payload.semester,
            credits=payload.credits,
            grading_scheme=payload.grading_scheme,
            start_date=payload.start_date,
            end_date=payload.end_date,
            syllabus_text=sanitize_syllabus_html(payload.syllabus_text),
            join_code=join_code,
            is_enrollment_open=not payload.is_template,
            is_template=payload.is_template,
            status=CourseStatus.UNPUBLISHED.value,
            created_by=actor.id,
        )
        try:
            await self.repo.create_course(course)
        except IntegrityError as exc:
            raise DuplicateResourceException(
                detail="Ma hoc phan va ma lop nay da ton tai trong hoc ky hien tai.",
                field="section_code",
            ) from exc

        await self.repo.create_enrollment(
            CourseEnrollment(
                course_id=course.id,
                user_id=actor.id,
                contextual_role=ContextualRole.INSTRUCTOR.value,
                enrollment_status=EnrollmentStatus.ACTIVE.value,
            )
        )
        if not course.is_template:
            from app.modules.gradebook.public_api import GradebookPublicService
            await GradebookPublicService(self.db).ensure_default_structure(course.id)
        return _to_course_detail(course, los=[], my_role=ContextualRole.INSTRUCTOR.value, student_count=0)

    async def list_templates(self, actor: User) -> List[CourseSummary]:
        await self._assert_can_create_course(actor)
        templates = await self.repo.list_templates()
        course_ids = [c.id for c in templates]
        _, lo_counts = await self.repo.count_course_metrics(course_ids)
        return [
            _to_course_summary(
                c,
                my_role=ContextualRole.INSTRUCTOR.value,
                student_count=0,
                lo_count=lo_counts.get(c.id, 0),
            )
            for c in templates
        ]

    async def clone_from_template(self, payload: CourseCloneRequest, actor: User) -> CourseDetail:
        """
        BR-03: Deep-copy ONLY syllabus metadata and Learning Objectives from template.
        NEVER copy course_enrollments, course_groups, grades, or submissions.
        """
        await self._assert_can_create_course(actor)
        template = await self.repo.get_course_by_id(payload.template_id)
        if template is None or not template.is_template:
            raise CourseNotFoundException("Khong tim thay mon hoc mau yeu cau.")

        new_join_code = await self._generate_unique_join_code()
        cloned = Course(
            course_code=template.course_code,
            section_code=payload.section_code.strip(),
            name=template.name,
            semester=payload.semester.strip(),
            credits=template.credits,
            grading_scheme=template.grading_scheme,
            start_date=payload.start_date,
            end_date=payload.end_date,
            syllabus_text=template.syllabus_text,
            join_code=new_join_code,
            is_enrollment_open=True,
            is_template=False,
            status=CourseStatus.UNPUBLISHED.value,
            created_by=actor.id,
        )
        try:
            await self.repo.create_course(cloned)
        except IntegrityError as exc:
            raise DuplicateResourceException(
                detail="Lop hoc phan nay da ton tai trong hoc ky hien tai.",
                field="section_code",
            ) from exc

        await self.repo.create_enrollment(
            CourseEnrollment(
                course_id=cloned.id,
                user_id=actor.id,
                contextual_role=ContextualRole.INSTRUCTOR.value,
                enrollment_status=EnrollmentStatus.ACTIVE.value,
            )
        )
        from app.modules.gradebook.public_api import GradebookPublicService
        await GradebookPublicService(self.db).ensure_default_structure(cloned.id)

        template_los = await self.repo.list_los(template.id)
        copied_los: List[LearningObjective] = []
        for lo in template_los:
            new_lo = LearningObjective(
                course_id=cloned.id,
                code=lo.code,
                description=lo.description,
                detail_description=lo.detail_description,
                weight_percent=lo.weight_percent,
                bloom_level=lo.bloom_level,
                order_index=lo.order_index,
            )
            await self.repo.create_lo(new_lo)
            copied_los.append(new_lo)

        return _to_course_detail(
            cloned,
            los=copied_los,
            my_role=ContextualRole.INSTRUCTOR.value,
            student_count=0,
        )

    async def get_course_detail(self, course_id: uuid.UUID, actor: User) -> CourseDetail:
        course, my_role = await self._assert_member(course_id, actor)
        los = await self.repo.list_los(course.id)
        student_counts, _ = await self.repo.count_course_metrics([course.id])
        return _to_course_detail(
            course,
            los=los,
            my_role=my_role,
            student_count=student_counts.get(course.id, 0),
        )

    async def update_syllabus(
        self,
        course_id: uuid.UUID,
        payload: SyllabusUpdate,
        actor: User,
    ) -> CourseDetail:
        course = await self._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        course.name = payload.name.strip()
        course.credits = payload.credits
        course.syllabus_text = sanitize_syllabus_html(payload.syllabus_text)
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

    async def import_syllabus_from_template(
        self,
        course_id: uuid.UUID,
        template_id: uuid.UUID,
        actor: User,
    ) -> SyllabusImportTemplateResponse:
        """BR-03 Subflow A-1: Copy syllabus_text and non-duplicate LOs into an existing course."""
        course = await self._assert_instructor(course_id, actor)
        assert_mutable(CourseStatus(course.status))

        template = await self.repo.get_course_by_id(template_id)
        if template is None or not template.is_template:
            raise CourseNotFoundException("Khong tim thay mon hoc mau yeu cau.")

        course.syllabus_text = template.syllabus_text
        course.updated_at = datetime.now(timezone.utc)
        await self.db.flush()

        existing_los = await self.repo.list_los(course.id)
        existing_codes = {lo.code.upper() for lo in existing_los}
        next_order = max((lo.order_index for lo in existing_los), default=0)

        template_los = await self.repo.list_los(template.id)
        copied_count = 0
        skipped: List[str] = []
        for t_lo in template_los:
            if t_lo.code.upper() in existing_codes:
                skipped.append(t_lo.code)
                continue
            next_order += 1
            await self.repo.create_lo(
                LearningObjective(
                    course_id=course.id,
                    code=t_lo.code,
                    description=t_lo.description,
                    detail_description=t_lo.detail_description,
                    weight_percent=t_lo.weight_percent,
                    bloom_level=t_lo.bloom_level,
                    order_index=next_order,
                )
            )
            existing_codes.add(t_lo.code.upper())
            copied_count += 1

        return SyllabusImportTemplateResponse(
            copied_los=copied_count,
            skipped_duplicate_codes=skipped,
        )

    async def transition_status(
        self,
        course_id: uuid.UUID,
        target_status: CourseStatus,
        actor: User,
    ) -> CourseDetail:
        course = await self._assert_instructor(course_id, actor)
        current_status = CourseStatus(course.status)
        assert_transition(current_status, target_status)

        course.status = target_status.value
        course.is_enrollment_open = (
            False if course.is_template else sync_enrollment_open(target_status)
        )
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
