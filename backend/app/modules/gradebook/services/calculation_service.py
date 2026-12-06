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

"""Gradebook calculation engine orchestration and snapshot persistence."""

from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import json
from typing import Dict, List, Optional, Sequence, Tuple
import uuid

from sqlalchemy import select

from app.modules.gradebook.calculation import (
    CalculationResult,
    ColumnInput,
    GradeCalculationError,
    GroupInput,
    calculate_final_grade,
    calculate_provisional_category_scores,
)
from app.modules.gradebook.models import (
    CourseFinalGrade,
    CourseGradebookCategory,
    Grade,
    GradeCalculationComponent,
    GradeCalculationRun,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.schemas import RecalculateResponse
from app.modules.gradebook.services.base_helper import HUNDRED, ZERO, GradebookBaseHelper
from app.modules.system.models import User


class GradebookCalculationService(GradebookBaseHelper):
    """Computes student and course final grades and records immutable runs."""

    async def load_calculation_inputs(
        self, course_id: uuid.UUID, user_id: uuid.UUID
    ) -> Tuple[List[GradebookGroup], List[GradebookColumn], Dict[uuid.UUID, Grade]]:
        groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        group_ids = {g.id for g in groups}
        columns = [
            c for c in await self.repo.list_columns(course_id)
            if c.is_active and c.group_id in group_ids
        ]
        grades = await self.db.execute(
            select(Grade).where(
                Grade.user_id == user_id,
                Grade.column_id.in_([c.id for c in columns]) if columns else False,
            )
        )
        grade_by_column = {grade.column_id: grade for grade in grades.scalars().all()}
        return groups, columns, grade_by_column

    @staticmethod
    def as_calc_inputs(
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
    ) -> List[GroupInput]:
        inputs: List[GroupInput] = []
        for group in groups:
            group_columns = [c for c in columns if c.group_id == group.id]
            inputs.append(
                GroupInput(
                    group_id=str(group.id),
                    category_scope=group.category_key,
                    weight_percent=Decimal(str(group.weight_percent)),
                    distribution_mode=group.distribution_mode,
                    columns=[
                        ColumnInput(
                            column_id=str(column.id),
                            max_points=Decimal(str(column.max_points)),
                            score=None if grades.get(column.id) is None else (
                                None if grades[column.id].official_score is None else Decimal(str(grades[column.id].official_score))
                            ),
                            weight_within_group=None if column.weight_within_group is None else Decimal(str(column.weight_within_group)),
                            multiplier=None if column.multiplier is None else Decimal(str(column.multiplier)),
                        )
                        for column in group_columns
                    ],
                    drop_lowest_count=group.drop_lowest_count,
                    is_hurdle=group.is_hurdle,
                    hurdle_min_score=Decimal(str(group.hurdle_min_score if group.hurdle_min_score is not None else 4)),
                )
            )
        return inputs

    @classmethod
    def ensure_ready(
        cls,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
    ) -> None:
        if not cls.categories_ready(categories, groups, columns):
            raise cls.error(409, "E-GB-100", "Cần đủ 100% category và group trong từng category trước khi tính điểm.")
        if not cls.subweights_ready(groups, columns):
            raise cls.error(409, "E-GB-08", "Cần hoàn tất phân bổ tỷ lệ/hệ số của các cột trước khi tính điểm.")

    @classmethod
    def input_digest(
        cls,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        structure_version: int,
    ) -> str:
        inputs = cls.as_calc_inputs(groups, columns, grades)
        snapshot = {
            "structure_version": structure_version,
            "categories": [
                {"key": category.category_key, "weight_percent": category.weight_percent, "active": category.is_active}
                for category in categories
            ],
            "groups": [
                {
                    "group_id": group.group_id, "scope": group.category_scope,
                    "weight_percent": group.weight_percent, "distribution_mode": group.distribution_mode,
                    "drop_lowest_count": group.drop_lowest_count, "is_hurdle": group.is_hurdle,
                    "hurdle_min_score": group.hurdle_min_score,
                    "columns": [
                        {
                            "column_id": column.column_id, "max_points": column.max_points, "score": column.score,
                            "weight_within_group": column.weight_within_group, "multiplier": column.multiplier,
                            "peer_factor": column.peer_factor,
                        }
                        for column in group.columns
                    ],
                }
                for group in inputs
            ],
        }
        return hashlib.sha256(
            json.dumps(snapshot, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")
        ).hexdigest()

    async def record_calculation_run(
        self,
        *,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        result: CalculationResult,
        structure_version: int,
        calculation_version: int,
        triggered_by: str,
        calculated_at: datetime,
    ) -> GradeCalculationRun:
        digest = self.input_digest(categories, groups, columns, grades, structure_version)
        hurdle_status = (
            "FAILED" if result.hurdle_failed
            else "PASSED" if any(group.is_hurdle for group in groups)
            else "NOT_APPLICABLE"
        )
        run = GradeCalculationRun(
            course_id=course_id, user_id=user_id, structure_version=structure_version,
            calculation_version=calculation_version, input_digest_sha256=digest,
            process_score_10=result.process_score_10, final_score_10=result.final_score_10,
            total_score_10=result.total_score_10, system_total_score_10=result.total_score_10,
            official_total_score_10=None,
            assignments_score_10=result.category_scores_10.get("assignments"),
            attendance_score_10=result.category_scores_10.get("attendance"),
            midterm_score_10=result.category_scores_10.get("midterm"),
            final_category_score_10=result.category_scores_10.get("final"),
            letter_grade=result.letter_grade, gpa_4=result.gpa_4, hurdle_status=hurdle_status,
            is_provisional=result.is_provisional, missing_count=result.missing_columns_count,
            category_breakdown=[
                {
                    "category_key": category.category_key, "display_order": category.display_order,
                    "weight_percent": str(category.weight_percent),
                    "score_10": str(result.category_scores_10.get(category.category_key))
                    if result.category_scores_10.get(category.category_key) is not None else None,
                    "contribution_to_total": str(result.category_contributions.get(category.category_key, ZERO)),
                }
                for category in categories
            ],
            triggered_by=triggered_by, calculated_at=calculated_at,
        )
        self.db.add(run)
        await self.db.flush()
        group_results = {item.group_id: item for item in result.groups}
        column_by_id = {str(item.id): item for item in columns}
        for group in groups:
            group_result = group_results[str(group.id)]
            self.db.add(GradeCalculationComponent(
                run_id=run.id, group_id=group.id, source_level="GROUP", source_type="GRADEBOOK_GROUP",
                source_id=group.id, group_title=group.group_name, normalized_score_10=group_result.score_10,
                group_weight=group.weight_percent, contribution_to_total=group_result.contribution_to_total,
                is_hurdle_source=group.is_hurdle,
                explanation_json={
                    "category_scope": group.category_key, "distribution_mode": group.distribution_mode,
                    "rounding_rule": "ROUND_HALF_UP_1DP", "dropped_column_ids": list(group_result.dropped_column_ids),
                },
            ))
            for column_result in group_result.columns:
                source_column = column_by_id.get(column_result.column_id)
                if source_column is None:
                    continue
                contribution_to_total = column_result.contribution_to_group * Decimal(str(group.weight_percent)) / HUNDRED
                source_grade = grades.get(source_column.id)
                self.db.add(GradeCalculationComponent(
                    run_id=run.id, group_id=group.id, column_id=source_column.id, source_level="COLUMN",
                    source_type=source_grade.source_type if source_grade else "MISSING",
                    source_id=source_grade.source_ref if source_grade and source_grade.source_ref else source_column.item_id,
                    group_title=group.group_name, column_title=source_column.title,
                    raw_score=column_result.raw_score, max_points=column_result.max_points,
                    normalized_score_10=column_result.normalized_score_10,
                    component_weight=column_result.effective_weight_percent, group_weight=group.weight_percent,
                    peer_factor=column_result.peer_factor,
                    late_penalty=source_grade.late_penalty_applied if source_grade else None,
                    contribution_to_group=column_result.contribution_to_group,
                    contribution_to_total=contribution_to_total, is_missing=column_result.is_missing,
                    is_dropped=column_result.is_dropped, is_hurdle_source=group.is_hurdle,
                    explanation_json={
                        "category_scope": group.category_key, "distribution_mode": group.distribution_mode,
                        "rounding_rule": "ROUND_HALF_UP_1DP",
                        "grade_id": str(source_grade.id) if source_grade else None,
                        "grade_version": source_grade.version if source_grade else None,
                        "item_type": source_column.item_type,
                        "item_id": str(source_column.item_id) if source_column.item_id else None,
                        "source_ref": str(source_grade.source_ref) if source_grade and source_grade.source_ref else None,
                        "graded_by": str(source_grade.graded_by) if source_grade and source_grade.graded_by else None,
                        "graded_at": source_grade.graded_at.isoformat() if source_grade and source_grade.graded_at else None,
                        "feedback": source_grade.instructor_feedback if source_grade else None,
                        "override_reason": source_grade.override_reason if source_grade else None,
                        "late_penalty_applied": str(source_grade.late_penalty_applied or 0) if source_grade else "0",
                    },
                ))
        return run

    async def calculate_one(
        self,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        *,
        require_ready: bool = True,
    ) -> CalculationResult:
        inputs = self.as_calc_inputs(groups, columns, grades)
        if require_ready:
            self.ensure_ready(categories, groups, columns)
        try:
            category_weights = {category.category_key: Decimal(str(category.weight_percent)) for category in categories}
            return calculate_final_grade(inputs, category_weights=category_weights)
        except GradeCalculationError as exc:
            raise self.error(422, "E-GB-CALC", str(exc)) from exc

    async def upsert_final_grade_and_run(
        self,
        *,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        categories: Sequence[CourseGradebookCategory],
        groups: Sequence[GradebookGroup],
        columns: Sequence[GradebookColumn],
        grades: Dict[uuid.UUID, Grade],
        result: CalculationResult,
        structure_version: int,
        triggered_by: str,
        calculated_at: datetime,
    ) -> CourseFinalGrade:
        final = await self.db.get(CourseFinalGrade, (course_id, user_id))
        if final is None:
            final = CourseFinalGrade(course_id=course_id, user_id=user_id, calculation_version=0)
            self.db.add(final)
        final.process_score_10 = result.process_score_10
        final.final_score_10 = result.final_score_10
        final.category_scores = {
            key: None if value is None else str(value)
            for key, value in result.category_scores_10.items()
        }
        final.total_score_10 = result.total_score_10
        final.system_total_score_10 = result.total_score_10
        final.official_total_score_10 = None
        final.status = "PROVISIONAL" if result.is_provisional else "PROPOSED"
        final.assignments_score_10 = result.category_scores_10.get("assignments")
        final.attendance_score_10 = result.category_scores_10.get("attendance")
        final.midterm_score_10 = result.category_scores_10.get("midterm")
        final.final_category_score_10 = result.category_scores_10.get("final")
        final.total_decision_status = "PROVISIONAL" if result.is_provisional else "READY_FOR_REVIEW"
        final.gpa_4 = result.gpa_4
        final.letter_grade = result.letter_grade
        final.hurdle_status = (
            "FAILED" if result.hurdle_failed
            else "PASSED" if any(group.is_hurdle for group in groups)
            else "NOT_APPLICABLE"
        )
        final.is_provisional = result.is_provisional
        final.calculation_version = (final.calculation_version or 0) + 1
        final.calculated_at = calculated_at
        await self.record_calculation_run(
            course_id=course_id, user_id=user_id, categories=categories, groups=groups,
            columns=columns, grades=grades, result=result, structure_version=structure_version,
            calculation_version=final.calculation_version, triggered_by=triggered_by,
            calculated_at=calculated_at,
        )
        return final

    async def recalculate_student(
        self, course_id: uuid.UUID, user_id: uuid.UUID, *, triggered_by: str = "GRADE_UPDATED"
    ) -> Optional[CourseFinalGrade]:
        """Recalculate a student's final grade or provisional category scores."""
        groups, columns, grades = await self.load_calculation_inputs(course_id, user_id)
        categories = await self.repo.list_categories(course_id)
        calculated_at = datetime.now(timezone.utc)
        if not self.categories_ready(categories, groups, columns):
            inputs = self.as_calc_inputs(groups, columns, grades)
            partial = calculate_provisional_category_scores(inputs)
            non_null_cats = [v for v in partial.values() if v is not None]
            provisional_total: Optional[Decimal] = None
            if non_null_cats:
                cat_weights = {c.category_key: Decimal(str(c.weight_percent)) for c in categories}
                total_cat_w = sum(cat_weights.values(), ZERO)
                if total_cat_w > ZERO:
                    weighted_sum = sum(
                        (partial[k] * cat_weights.get(k, ZERO) / HUNDRED for k in partial if partial[k] is not None),
                        ZERO,
                    )
                    provisional_total = weighted_sum.quantize(Decimal("0.01"))
                else:
                    provisional_total = (sum(non_null_cats, ZERO) / Decimal(len(non_null_cats))).quantize(Decimal("0.01"))
            final = await self.db.get(CourseFinalGrade, (course_id, user_id))
            if final is None:
                final = CourseFinalGrade(course_id=course_id, user_id=user_id, calculation_version=0)
                self.db.add(final)
            final.category_scores = {k: None if v is None else str(v) for k, v in partial.items()}
            final.assignments_score_10 = partial.get("assignments")
            final.attendance_score_10 = partial.get("attendance")
            final.midterm_score_10 = partial.get("midterm")
            final.final_category_score_10 = partial.get("final")
            final.total_score_10 = provisional_total
            final.system_total_score_10 = provisional_total
            final.official_total_score_10 = None
            final.letter_grade = None
            final.gpa_4 = None
            final.status = "PROVISIONAL"
            final.total_decision_status = "PROVISIONAL"
            final.is_provisional = True
            final.calculation_version = (final.calculation_version or 0) + 1
            final.calculated_at = calculated_at
            await self.db.flush()
            return final
        result = await self.calculate_one(categories, groups, columns, grades, require_ready=True)
        version = await self.repo.get_structure_version(course_id)
        return await self.upsert_final_grade_and_run(
            course_id=course_id, user_id=user_id, categories=categories, groups=groups,
            columns=columns, grades=grades, result=result,
            structure_version=version.structure_version if version else 1,
            triggered_by=triggered_by, calculated_at=calculated_at,
        )

    async def recalculate(self, course_id: uuid.UUID, actor: User) -> RecalculateResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        await self.assert_unlocked(course_id)
        categories = await self.repo.list_categories(course_id)
        groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        columns_all = await self.repo.list_columns(course_id)
        columns = [c for c in columns_all if c.is_active and c.group_id in {g.id for g in groups}]
        students = await self.course_public.list_active_students(course_id)
        now = datetime.now(timezone.utc)
        if not self.categories_ready(categories, groups, columns):
            version = await self.repo.get_structure_version_for_update(course_id)
            structure_version = version.structure_version if version else 1
            for student in students:
                await self.recalculate_student(course_id, student.user_id, triggered_by="RECALCULATE")
            await self.repo.add_audit(
                actor_id=actor.id, course_id=course_id, action_type="COURSE_RECALCULATED",
                entity_name="CourseFinalGrade", entity_id=course_id, old_values=None,
                new_values={"students_calculated": len(students), "provisional_only": True, "structure_version": structure_version},
                reason="Recalculated provisional course grades",
            )
            await self.db.commit()
            return RecalculateResponse(
                course_id=course_id, students_calculated=len(students),
                is_provisional_count=len(students), structure_version=structure_version, calculated_at=now,
            )
        self.ensure_ready(categories, groups, columns)
        all_grades = await self.repo.list_grades(course_id)
        grade_map: Dict[Tuple[uuid.UUID, uuid.UUID], Grade] = {
            (grade.user_id, grade.column_id): grade for grade in all_grades
        }
        version = await self.repo.get_structure_version_for_update(course_id)
        structure_version = version.structure_version if version else 1
        provisional = 0
        for student in students:
            cells = {
                column.id: grade_map[(student.user_id, column.id)]
                for column in columns
                if (student.user_id, column.id) in grade_map
            }
            result = await self.calculate_one(categories, groups, columns, cells, require_ready=True)
            if result.is_provisional:
                provisional += 1
            await self.upsert_final_grade_and_run(
                course_id=course_id, user_id=student.user_id, categories=categories, groups=groups,
                columns=columns, grades=cells, result=result, structure_version=structure_version,
                triggered_by="RECALCULATE", calculated_at=now,
            )

        await self.repo.add_audit(
            actor_id=actor.id, course_id=course_id, action_type="COURSE_RECALCULATED",
            entity_name="CourseFinalGrade", entity_id=course_id, old_values=None,
            new_values={"students_calculated": len(students), "structure_version": structure_version},
            reason=None,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.course.calculated", "CourseFinalGrade", course_id,
            {"course_id": str(course_id), "students_calculated": len(students), "structure_version": structure_version, "calculated_at": now.isoformat()},
        )
        await self.db.flush()
        await self.db.commit()
        return RecalculateResponse(
            course_id=course_id, students_calculated=len(students),
            is_provisional_count=provisional, structure_version=structure_version, calculated_at=now,
        )
