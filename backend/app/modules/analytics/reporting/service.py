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

"""Academic report service (T2-P-M6-03): authorization, grade calculation, export orchestration."""

from dataclasses import replace
from decimal import Decimal
from typing import Any, Dict, List, Optional
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.analytics.reporting.csv_builder import build_csv
from app.modules.analytics.reporting.data_provider import (
    CourseGradeMatrixDTO,
    DefaultGradebookExportProvider,
    GradebookExportProvider,
    LoCompetencyDTO,
)
from app.modules.analytics.reporting.excel_builder import build_excel
from app.modules.analytics.reporting.exceptions import (
    MissingGradesConfirmationRequiredException,
    ReportAccessDeniedException,
    ReportDataUnavailableException,
)
from app.modules.analytics.reporting.pdf_builder import build_pdf
from app.modules.analytics.reporting.sanitizer import build_filename, convert_grade, round_score
from app.modules.analytics.reporting.schemas import (
    DEFAULT_FACULTY_NAME,
    DEFAULT_SCHOOL_NAME,
    WATERMARK_TEXT,
    ExportFormat,
    ExportPreviewResponse,
    ExportResult,
    GradeRowPreview,
    LoRow,
    LoRowPreview,
    ReportData,
    StudentGradeRow,
)
from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import CoursePublicService
from app.modules.gradebook.calculation import ColumnInput, GroupInput, calculate_final_grade
from app.modules.gradebook.repository import GradebookRepository
from app.modules.system.models import SystemAuditLog

ADMIN_ROLES = {"ADMIN", "SUPER_ADMIN"}
MEDIA_TYPES = {
    ExportFormat.EXCEL: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ExportFormat.CSV: "text/csv; charset=utf-8",
    ExportFormat.PDF: "application/pdf",
}


def _float(value: Optional[Decimal]) -> Optional[float]:
    return None if value is None else float(value)


from app.modules.analytics.reporting.calculator import compute_student_rows  # noqa: E402


class ReportingService:
    def __init__(
        self,
        db: AsyncSession,
        provider: Optional[GradebookExportProvider] = None,
        course_service: Optional[CoursePublicService] = None,
    ):
        self.db = db
        self.provider = provider or DefaultGradebookExportProvider(db)
        self.course_service = course_service or CoursePublicService(db)

    async def _authorize(self, course_id: uuid.UUID, user: Any) -> None:
        is_admin = str(getattr(user, "system_role", "") or "").upper() in ADMIN_ROLES
        try:
            await self.course_service.assert_course_role(
                course_id=course_id,
                user_id=user.id,
                allowed_roles=[ContextualRole.INSTRUCTOR],
                is_admin=is_admin,
            )
        except CourseForbiddenException as exc:
            raise ReportAccessDeniedException() from exc

    async def build_report_data(
        self,
        course_id: uuid.UUID,
        *,
        school_name: Optional[str] = None,
        faculty_name: Optional[str] = None,
    ) -> ReportData:
        course = await self.course_service.get_course_info(course_id)
        if course is None:
            raise ReportDataUnavailableException("Course not found.")
        lock = await self.provider.get_lock_status(course_id)
        matrix = await self.provider.get_grade_matrix(course_id)
        lo_profile = await self.provider.get_lo_competency_profile(course_id)

        category_weights = None
        group_meta = None
        column_meta = None
        if isinstance(self.provider, DefaultGradebookExportProvider):
            repo = GradebookRepository(self.db)
            cats = await repo.list_categories(course_id)
            if cats:
                category_weights = {c.category_key: Decimal(str(c.weight_percent)) for c in cats if c.is_active}
            grps = await repo.list_groups(course_id)
            group_meta = {
                g.id: {
                    "category_key": g.category_key,
                    "distribution_mode": g.distribution_mode,
                    "drop_lowest_count": g.drop_lowest_count,
                }
                for g in grps
            }
            cols = await repo.list_columns(course_id)
            column_meta = {
                c.id: {
                    "weight_within_group": None if c.weight_within_group is None else Decimal(str(c.weight_within_group)),
                    "multiplier": None if c.multiplier is None else Decimal(str(c.multiplier)),
                }
                for c in cols
            }

        try:
            group_names, rows = compute_student_rows(
                matrix, lo_profile,
                category_weights=category_weights,
                group_meta=group_meta,
                column_meta=column_meta,
            )
        except Exception as exc:
            from app.modules.gradebook.calculation import GradeCalculationError
            from fastapi import HTTPException
            if isinstance(exc, GradeCalculationError):
                raise HTTPException(status_code=422, detail={"code": "E-REP-UNCONFIGURED", "message": str(exc)}) from exc
            raise
        lo_rows = [
            LoRow(
                code=p.lo.code,
                description=p.lo.description,
                bloom_level=p.lo.bloom_level.value,
                criterion_titles=p.criterion_titles,
                max_points=p.criterion_max_points,
            )
            for p in lo_profile
        ]
        resolved_school = (school_name or "").strip() or DEFAULT_SCHOOL_NAME
        resolved_faculty = (faculty_name or "").strip() or DEFAULT_FACULTY_NAME
        return ReportData(
            course_code=course.course_code,
            section_code=course.section_code,
            course_name=course.name,
            semester=course.semester,
            credits=course.credits,
            is_locked=lock.is_locked,
            locked_at=lock.locked_at,
            group_names=group_names,
            rows=rows,
            lo_rows=lo_rows,
            school_name=resolved_school,
            faculty_name=resolved_faculty,
            calculation_version=matrix.calculation_version,
        )

    @staticmethod
    def _filenames(data: ReportData) -> Dict[str, str]:
        return {
            fmt.value: build_filename(data.section_code, data.course_code, data.is_locked, fmt.value)
            for fmt in ExportFormat
        }

    async def preview(
        self,
        course_id: uuid.UUID,
        user: Any,
        *,
        school_name: Optional[str] = None,
        faculty_name: Optional[str] = None,
    ) -> ExportPreviewResponse:
        await self._authorize(course_id, user)
        data = await self.build_report_data(course_id, school_name=school_name, faculty_name=faculty_name)
        return ExportPreviewResponse(
            course_id=course_id,
            course_code=data.course_code,
            section_code=data.section_code,
            course_name=data.course_name,
            is_locked=data.is_locked,
            locked_at=data.locked_at,
            total_students=len(data.rows),
            missing_grade_students_count=data.missing_count,
            requires_confirmation=not data.is_locked,
            watermark_text=None,
            group_names=data.group_names,
            grade_rows=[
                GradeRowPreview(
                    user_id=r.user_id,
                    user_code=r.user_code,
                    full_name=r.full_name,
                    group_scores={k: _float(v) for k, v in r.group_scores.items()},
                    total_score=_float(r.total_score),
                    letter_grade=r.letter_grade,
                    scale4=_float(r.scale4),
                    hurdle_failed=r.hurdle_failed,
                    missing=r.missing,
                    unconfigured=r.unconfigured,
                )
                for r in data.rows
            ],
            lo_rows=[
                LoRowPreview(
                    code=lo.code,
                    description=lo.description,
                    bloom_level=lo.bloom_level,
                    criterion_titles=list(lo.criterion_titles),
                    max_points=float(lo.max_points),
                )
                for lo in data.lo_rows
            ],
            filenames=self._filenames(data),
            unsupported_evidence_notice=(
                "Chưa hỗ trợ Sheet 3 nhật ký minh chứng/điểm danh; hệ thống không tuyên bố đã xuất dữ liệu này."
            ),
        )

    async def export(
        self,
        course_id: uuid.UUID,
        user: Any,
        fmt: ExportFormat,
        confirm_draft: bool = False,
        *,
        school_name: Optional[str] = None,
        faculty_name: Optional[str] = None,
    ) -> ExportResult:
        await self._authorize(course_id, user)
        data = await self.build_report_data(course_id, school_name=school_name, faculty_name=faculty_name)
        if not data.is_locked and not confirm_draft:
            raise MissingGradesConfirmationRequiredException(data.missing_count)
        builders = {
            ExportFormat.EXCEL: build_excel,
            ExportFormat.CSV: build_csv,
            ExportFormat.PDF: build_pdf,
        }
        content = builders[fmt](data)
        # Export is an auditable academic action. The report is generated from
        # one in-memory matrix/lock snapshot; record that exact state and the
        # draft confirmation decision in the same transaction.
        self.db.add(SystemAuditLog(
            actor_id=user.id,
            action="ACADEMIC_REPORT_EXPORTED",
            module="analytics.reporting",
            details={
                "course_id": str(course_id),
                "format": fmt.value,
                "filename": build_filename(data.section_code, data.course_code, data.is_locked, fmt.value),
                "is_locked": data.is_locked,
                "confirm_draft": confirm_draft,
                "student_count": len(data.rows),
                "missing_grade_count": data.missing_count,
                "lo_count": len(data.lo_rows),
                "calculation_version": data.calculation_version,
            },
        ))
        await self.db.commit()
        return ExportResult(
            content=content,
            media_type=MEDIA_TYPES[fmt],
            filename=build_filename(data.section_code, data.course_code, data.is_locked, fmt.value),
        )
