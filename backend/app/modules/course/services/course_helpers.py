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

_ALLOWED_HTML_TAGS = {
    "p", "br", "strong", "b", "em", "i", "u", "s",
    "ul", "ol", "li", "h1", "h2", "h3", "h4",
    "table", "thead", "tbody", "tr", "th", "td",
    "blockquote", "code", "pre", "a",
}
_VOID_HTML_TAGS = {"br"}
_SAFE_URL_SCHEMES = ("http://", "https://", "mailto:")


class _AllowlistHtmlSanitizer(HTMLParser):
    """Minimal allowlist HTML sanitizer for TipTap syllabus content."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self._parts: List[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        lower = tag.lower()
        if lower in ("script", "style"):
            self._skip_depth += 1
            return
        if self._skip_depth > 0 or lower not in _ALLOWED_HTML_TAGS:
            return
        if lower == "a":
            href = next((v for k, v in attrs if k.lower() == "href" and v), None)
            if href and href.strip().lower().startswith(_SAFE_URL_SCHEMES):
                safe_href = escape(href.strip(), quote=True)
                self._parts.append(f'<a href="{safe_href}" rel="noopener noreferrer">')
            else:
                self._parts.append("<a>")
        else:
            self._parts.append(f"<{lower}>")

    def handle_endtag(self, tag: str) -> None:
        lower = tag.lower()
        if lower in ("script", "style") and self._skip_depth > 0:
            self._skip_depth -= 1
            return
        if self._skip_depth > 0 or lower not in _ALLOWED_HTML_TAGS or lower in _VOID_HTML_TAGS:
            return
        self._parts.append(f"</{lower}>")

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            self._parts.append(escape(data))

    def get_html(self) -> str:
        return "".join(self._parts)


def sanitize_syllabus_html(raw_html: Optional[str]) -> Optional[str]:
    """Sanitize rich-text syllabus HTML using a strict tag allowlist."""
    if raw_html is None:
        return None
    sanitizer = _AllowlistHtmlSanitizer()
    sanitizer.feed(raw_html)
    sanitizer.close()
    return sanitizer.get_html()


class JoinCodeRateLimiter:
    """In-process per-user rate limiter (5 attempts/minute) for POST /courses/join."""

    def __init__(self, max_attempts: int = 5, window_seconds: int = 60):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._attempts: Dict[str, Deque[float]] = defaultdict(deque)

    def check_and_record(self, key: str) -> None:
        now = datetime.now(timezone.utc).timestamp()
        bucket = self._attempts[key]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_attempts:
            retry_after = int(self.window_seconds - (now - bucket[0]))
            raise JoinCodeRateLimitException(retry_after_seconds=max(1, retry_after))
        bucket.append(now)

    def reset_all(self) -> None:
        self._attempts.clear()


default_join_rate_limiter = JoinCodeRateLimiter()


def _to_lo_response(lo: LearningObjective) -> LOResponse:
    return LOResponse(
        id=lo.id,
        course_id=lo.course_id,
        code=lo.code,
        description=lo.description,
        detail_description=lo.detail_description,
        weight_percent=float(lo.weight_percent) if lo.weight_percent is not None else None,
        bloom_level=BloomLevel(lo.bloom_level),
        order_index=lo.order_index,
        created_at=lo.created_at,
        updated_at=lo.updated_at,
    )


def _to_course_summary(
    course: Course,
    my_role: Optional[str] = None,
    student_count: int = 0,
    lo_count: int = 0,
) -> CourseSummary:
    return CourseSummary(
        id=course.id,
        course_code=course.course_code,
        section_code=course.section_code,
        name=course.name,
        semester=course.semester,
        credits=course.credits,
        start_date=course.start_date,
        end_date=course.end_date,
        is_template=course.is_template,
        is_enrollment_open=course.is_enrollment_open,
        status=CourseStatus(course.status),
        my_role=ContextualRole(my_role) if my_role else None,
        student_count=student_count,
        lo_count=lo_count,
    )


def _to_course_detail(
    course: Course,
    los: List[LearningObjective],
    my_role: Optional[str] = None,
    student_count: int = 0,
) -> CourseDetail:
    return CourseDetail(
        id=course.id,
        course_code=course.course_code,
        section_code=course.section_code,
        name=course.name,
        semester=course.semester,
        credits=course.credits,
        grading_scheme=course.grading_scheme,
        start_date=course.start_date,
        end_date=course.end_date,
        syllabus_text=course.syllabus_text,
        join_code=course.join_code,
        is_template=course.is_template,
        is_enrollment_open=course.is_enrollment_open,
        status=CourseStatus(course.status),
        my_role=ContextualRole(my_role) if my_role else None,
        student_count=student_count,
        lo_count=len(los),
        created_by=course.created_by,
        created_at=course.created_at,
        updated_at=course.updated_at,
        learning_objectives=[_to_lo_response(lo) for lo in los],
    )
