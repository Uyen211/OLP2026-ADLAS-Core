# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Gradebook matrix and student calculation breakdown queries."""

from decimal import Decimal
from typing import Dict, List, Sequence
import uuid

from sqlalchemy import select

from app.modules.gradebook.calculation import CalculationResult, calculate_provisional_category_scores
from app.modules.gradebook.models import (
    CourseGradebookCategory,
    Grade,
    GradeCalculationRun,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.schemas import (
    CalculationBreakdownResponse,
    ColumnBreakdownItem,
    GradeColumnCellResponse,
    GradebookPageResponse,
    GroupBreakdownItem,
    StudentGradeRow,
)
from app.modules.gradebook.services.base_helper import HUNDRED, ZERO, GradebookBaseHelper
from app.modules.gradebook.services.calculation_service import GradebookCalculationService
from app.modules.gradebook.services.structure_service import GradebookStructureService
from app.modules.system.models import User


class GradebookBreakdownService(GradebookBaseHelper):
    """Provides full instructor matrix and student evidence breakdown."""

    @staticmethod
    def _group_breakdown(
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        result: CalculationResult,
    ) -> List[GroupBreakdownItem]:
        by_id = {item.group_id: item for item in result.groups}
        column_by_id = {str(column.id): column for column in columns}
        category_weights = {category.category_key: Decimal(str(category.weight_percent)) for category in categories}
        return [
            GroupBreakdownItem(
                group_id=group.id,
                group_name=group.group_name,
                category_scope=group.category_key,
                score_10=by_id[str(group.id)].score_10,
                weight_percent=Decimal(str(group.weight_percent)),
                category_weight_percent=category_weights.get(group.category_key, ZERO),
                missing_count=by_id[str(group.id)].missing_count,
                dropped_column_ids=list(by_id[str(group.id)].dropped_column_ids),
                hurdle_failed=by_id[str(group.id)].hurdle_failed,
                contribution_to_total=by_id[str(group.id)].contribution_to_total,
                columns=[
                    ColumnBreakdownItem(
                        column_id=uuid.UUID(column.column_id),
                        title=column_by_id[column.column_id].title,
                        item_type=column_by_id[column.column_id].item_type,
                        item_id=column_by_id[column.column_id].item_id,
                        grade_id=grades.get(uuid.UUID(column.column_id)).id if grades.get(uuid.UUID(column.column_id)) else None,
                        grade_version=grades.get(uuid.UUID(column.column_id)).version if grades.get(uuid.UUID(column.column_id)) else 0,
                        source_type=grades.get(uuid.UUID(column.column_id)).source_type if grades.get(uuid.UUID(column.column_id)) else "MISSING",
                        source_ref=grades.get(uuid.UUID(column.column_id)).source_ref if grades.get(uuid.UUID(column.column_id)) else None,
                        submission_id=getattr(grades.get(uuid.UUID(column.column_id)), "submission_id", None) if grades.get(uuid.UUID(column.column_id)) else None,
                        graded_by=grades.get(uuid.UUID(column.column_id)).graded_by if grades.get(uuid.UUID(column.column_id)) else None,
                        graded_at=grades.get(uuid.UUID(column.column_id)).graded_at if grades.get(uuid.UUID(column.column_id)) else None,
                        instructor_feedback=grades.get(uuid.UUID(column.column_id)).instructor_feedback if grades.get(uuid.UUID(column.column_id)) else None,
                        override_reason=grades.get(uuid.UUID(column.column_id)).override_reason if grades.get(uuid.UUID(column.column_id)) else None,
                        late_penalty_applied=Decimal(str(grades.get(uuid.UUID(column.column_id)).late_penalty_applied or 0)) if grades.get(uuid.UUID(column.column_id)) else ZERO,
                        raw_score=column.raw_score,
                        max_points=column.max_points,
                        normalized_score_10=column.normalized_score_10,
                        peer_factor=column.peer_factor,
                        effective_weight_percent=column.effective_weight_percent,
                        contribution_to_group=column.contribution_to_group,
                        contribution_to_total=(
                            column.contribution_to_group * Decimal(str(group.weight_percent)) / HUNDRED
                            * category_weights.get(group.category_key, ZERO) / HUNDRED
                        ),
                        is_missing=column.is_missing,
                        is_dropped=column.is_dropped,
                    )
                    for column in by_id[str(group.id)].columns
                ],
            )
            for group in groups
        ]

    async def get_breakdown(
        self, course_id: uuid.UUID, user_id: uuid.UUID, actor: User
    ) -> CalculationBreakdownResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        students = await self.course_public.list_active_students(course_id)
        if user_id not in {student.user_id for student in students}:
            raise self.error(404, "E-GB-STUDENT", "Không tìm thấy sinh viên đang học môn này.")
        calc = GradebookCalculationService(self.db, self.repo)
        groups, columns, grades = await calc.load_calculation_inputs(course_id, user_id)
        categories = await self.repo.list_categories(course_id)
        is_ready = self.categories_ready(categories, groups, columns)
        warning_message = None
        if not is_ready:
            active_total = sum((Decimal(str(c.weight_percent)) for c in categories if c.is_active), ZERO)
            warning_message = (
                f"Cấu trúc trọng số hiện mới đạt {active_total}%/100% hoặc chưa đủ nhóm/tỷ lệ cột con; "
                "điểm tổng kết chỉ mang tính tham khảo tạm thời."
            )
        result = await calc.calculate_one(categories, groups, columns, grades, require_ready=False)
        version = await self.repo.get_structure_version(course_id)
        structure_version = version.structure_version if version else 1
        current_digest = calc.input_digest(categories, groups, columns, grades, structure_version)
        persisted = await self.db.execute(
            select(GradeCalculationRun)
            .where(GradeCalculationRun.course_id == course_id, GradeCalculationRun.user_id == user_id)
            .order_by(GradeCalculationRun.calculation_version.desc())
            .limit(1)
        )
        latest_run = persisted.scalar_one_or_none()
        return CalculationBreakdownResponse(
            course_id=course_id,
            user_id=user_id,
            process_score_10=result.process_score_10,
            final_score_10=result.final_score_10,
            total_score_10=result.total_score_10 if is_ready else None,
            letter_grade=result.letter_grade if is_ready else None,
            gpa_4=result.gpa_4 if is_ready else None,
            hurdle_failed=result.hurdle_failed,
            exam_banned=result.exam_banned,
            is_provisional=result.is_provisional or not is_ready,
            missing_columns_count=result.missing_columns_count,
            calculation_run_id=None if latest_run is None else latest_run.id,
            input_digest_sha256=None if latest_run is None else latest_run.input_digest_sha256,
            current_input_digest_sha256=current_digest,
            calculation_is_current=latest_run is not None and latest_run.input_digest_sha256 == current_digest,
            warning_message=warning_message,
            categories=[
                {
                    "category_key": category.category_key, "display_order": category.display_order,
                    "weight_percent": Decimal(str(category.weight_percent)),
                    "score_10": result.category_scores_10.get(category.category_key),
                    "contribution_to_total": result.category_contributions.get(category.category_key, ZERO),
                }
                for category in categories
            ],
            groups=self._group_breakdown(categories, groups, columns, grades, result),
        )

    async def get_gradebook(self, course_id: uuid.UUID, actor: User) -> GradebookPageResponse:
        info = await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        structure = await GradebookStructureService(self.db, self.repo).get_structure(course_id, actor)
        groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        columns_all = await self.repo.list_columns(course_id)
        columns = [c for c in columns_all if c.is_active and c.group_id in {g.id for g in groups}]
        grades = await self.repo.list_grades(course_id)
        grade_map = {(grade.user_id, grade.column_id): grade for grade in grades}
        finals = await self.repo.list_final_grades(course_id)
        final_map = {item.user_id: item for item in finals}
        enrollments = await self.course_public.list_active_students(course_id)
        rows: List[StudentGradeRow] = []
        for student in enrollments:
            cells = {
                str(column.id): GradeColumnCellResponse(
                    grade_id=grade_map[(student.user_id, column.id)].id,
                    official_score=None if grade_map[(student.user_id, column.id)].official_score is None else Decimal(str(grade_map[(student.user_id, column.id)].official_score)),
                    proposed_ai_score=None if grade_map[(student.user_id, column.id)].proposed_ai_score is None else Decimal(str(grade_map[(student.user_id, column.id)].proposed_ai_score)),
                    is_overridden=grade_map[(student.user_id, column.id)].is_overridden,
                    version=grade_map[(student.user_id, column.id)].version,
                )
                for column in columns
                if (student.user_id, column.id) in grade_map
            }
            final = final_map.get(student.user_id)
            student_grades = {
                column.id: grade_map[(student.user_id, column.id)]
                for column in columns
                if (student.user_id, column.id) in grade_map
            }
            computed_categories = (
                {
                    category.category_key: (
                        None if final.category_scores.get(category.category_key) is None
                        else Decimal(str(final.category_scores[category.category_key]))
                    )
                    for category in structure.categories
                }
                if final is not None and final.category_scores
                else calculate_provisional_category_scores(
                    GradebookCalculationService.as_calc_inputs(groups, columns, student_grades)
                )
            )
            missing_count = sum(
                1 for column in columns
                if (student.user_id, column.id) not in grade_map
                or grade_map[(student.user_id, column.id)].official_score is None
            )
            provisional_total = None
            if final is None or final.total_score_10 is None:
                weighted_sum = sum(
                    (
                        (computed_categories.get(cat.category_key) or Decimal("0"))
                        * Decimal(str(cat.weight_percent))
                        / Decimal("100")
                        for cat in structure.categories
                        if computed_categories.get(cat.category_key) is not None
                    ),
                    Decimal("0"),
                )
                if any(computed_categories.get(cat.category_key) is not None for cat in structure.categories):
                    provisional_total = weighted_sum.quantize(Decimal("0.01"))
            rows.append(
                StudentGradeRow(
                    user_id=student.user_id,
                    user_code=student.user_code,
                    full_name=student.full_name,
                    email=student.email,
                    cells=cells,
                    category_scores=computed_categories,
                    process_score_10=None if final is None else final.process_score_10,
                    final_score_10=None if final is None else final.final_score_10,
                    total_score_10=provisional_total if (final is None or final.total_score_10 is None) else final.total_score_10,
                    gpa_4=None if final is None else final.gpa_4,
                    letter_grade=None if final is None else final.letter_grade,
                    hurdle_status="NOT_APPLICABLE" if final is None else final.hurdle_status,
                    is_provisional=True if final is None else final.is_provisional,
                    missing_columns_count=missing_count,
                )
            )
        calculated_at = max((item.calculated_at for item in finals), default=None)
        return GradebookPageResponse(
            course_id=course_id,
            course_name=info.name,
            structure_version=structure.structure_version,
            total_weight=structure.total_weight,
            is_ready=structure.is_ready,
            categories=structure.categories,
            groups=[group for group in structure.groups if group.is_active],
            students=rows,
            calculated_at=calculated_at,
        )
