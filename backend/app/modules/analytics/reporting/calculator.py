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

"""Canonical student row & LO attainment computation for academic reports."""

from dataclasses import replace
from decimal import Decimal
from typing import Any, Dict, List, Optional
import uuid

from app.modules.analytics.reporting.data_provider import (
    CourseGradeMatrixDTO,
    LoCompetencyDTO,
)
from app.modules.analytics.reporting.sanitizer import convert_grade, round_score
from app.modules.analytics.reporting.schemas import StudentGradeRow
from app.modules.gradebook.calculation import (
    ColumnInput,
    GradeCalculationError,
    GroupInput,
    calculate_final_grade,
    calculate_provisional_category_scores,
)


def _extract_lo_scores(rubric_scores: Any) -> Dict[str, Decimal]:
    """Best-effort: accept {lo_id: score} or [{lo_id, score}] structures."""
    result: Dict[str, Decimal] = {}
    try:
        if isinstance(rubric_scores, dict):
            items = [(str(k), v) for k, v in rubric_scores.items()]
        elif isinstance(rubric_scores, list):
            items = [(str(i.get("lo_id")), i.get("score")) for i in rubric_scores if isinstance(i, dict)]
        else:
            return result
        for key, value in items:
            if isinstance(value, (int, float, Decimal, str)) and not isinstance(value, bool):
                result[key] = Decimal(str(value))
    except (ArithmeticError, ValueError):
        return {}
    return result


def compute_student_rows(
    matrix: CourseGradeMatrixDTO,
    lo_profile: List[LoCompetencyDTO],
    *,
    category_weights: Optional[Dict[str, Decimal]] = None,
    group_meta: Optional[Dict[uuid.UUID, Dict[str, Any]]] = None,
    column_meta: Optional[Dict[uuid.UUID, Dict[str, Any]]] = None,
) -> tuple[List[str], List[StudentGradeRow]]:
    """Canonical grade calculation using GradebookCalculation + TT08 conversion."""
    groups: Dict[uuid.UUID, Dict[str, Any]] = {}
    for column in matrix.columns:
        g_meta = (group_meta or {}).get(column.group_id, {})
        group = groups.setdefault(
            column.group_id,
            {
                "name": column.group_name,
                "weight": Decimal(column.weight_percent),
                "category_scope": g_meta.get("category_key", "assignments"),
                "distribution_mode": g_meta.get("distribution_mode", "EQUAL"),
                "drop_lowest_count": g_meta.get("drop_lowest_count", 0),
                "is_hurdle": column.is_hurdle,
                "hurdle_min": column.hurdle_min_score,
                "columns": [],
            },
        )
        group["columns"].append(column)
    cells = {(c.column_id, c.user_id): c for c in matrix.cells}
    lo_by_id = {p.lo.id: p for p in lo_profile}
    criterion_to_lo = {
        criterion_id: lo_id
        for profile in lo_profile
        for criterion_id, lo_id in profile.criterion_id_to_lo_id.items()
    }
    total_weight = sum((g["weight"] for g in groups.values()), Decimal("0"))
    if category_weights is not None:
        total_weight = sum(category_weights.values(), Decimal("0"))
    unconfigured = not groups or total_weight <= 0

    rows: List[StudentGradeRow] = []
    for student in matrix.students:
        lo_sums: Dict[str, Decimal] = {}
        group_inputs: List[GroupInput] = []
        for gid, group in groups.items():
            col_inputs: List[ColumnInput] = []
            for column in group["columns"]:
                cell = cells.get((column.column_id, student.user_id))
                if cell is not None and cell.rubric_scores:
                    for key, score in _extract_lo_scores(cell.rubric_scores).items():
                        lo_id = criterion_to_lo.get(key, key)
                        lo_sums[lo_id] = lo_sums.get(lo_id, Decimal("0")) + score
                c_meta = (column_meta or {}).get(column.column_id, {})
                col_inputs.append(
                    ColumnInput(
                        column_id=str(column.column_id),
                        max_points=Decimal(str(column.max_points)),
                        score=None if cell is None or cell.official_score is None else Decimal(str(cell.official_score)),
                        weight_within_group=c_meta.get("weight_within_group"),
                        multiplier=c_meta.get("multiplier"),
                    )
                )
            group_inputs.append(
                GroupInput(
                    group_id=str(gid),
                    category_scope=group["category_scope"],
                    weight_percent=group["weight"],
                    distribution_mode=group["distribution_mode"],
                    columns=col_inputs,
                    drop_lowest_count=group["drop_lowest_count"],
                    is_hurdle=group["is_hurdle"],
                    hurdle_min_score=Decimal(str(group["hurdle_min"] if group["hurdle_min"] is not None else 4)),
                )
            )

        group_scores: Dict[str, Optional[Decimal]] = {}
        if unconfigured:
            missing = True
            hurdle_failed = False
            total: Optional[Decimal] = None
            partial = calculate_provisional_category_scores(group_inputs) if groups else {}
            for g in groups.values():
                group_scores[g["name"]] = partial.get(g["category_scope"])
        else:
            effective_cat_weights = category_weights
            calc_inputs = group_inputs
            if effective_cat_weights is None and total_weight > 0 and total_weight != Decimal("100"):
                calc_inputs = [
                    replace(
                        gi,
                        weight_percent=(gi.weight_percent / total_weight * Decimal("100")).quantize(Decimal("0.01")),
                    )
                    for gi in group_inputs
                ]
            try:
                calc = calculate_final_grade(calc_inputs, category_weights=effective_cat_weights)
                by_gid = {item.group_id: item for item in calc.groups}
                for gid, g in groups.items():
                    group_scores[g["name"]] = by_gid[str(gid)].score_10
                missing = calc.is_provisional
                hurdle_failed = calc.hurdle_failed and not missing
                total = None if missing else calc.total_score_10
            except GradeCalculationError:
                partial = calculate_provisional_category_scores(calc_inputs)
                for g in groups.values():
                    group_scores[g["name"]] = partial.get(g["category_scope"])
                missing = True
                hurdle_failed = False
                total = None

        conversion = convert_grade(total, hurdle_failed)
        lo_attainment: Dict[str, Optional[Decimal]] = {}
        for lo_id, profile in lo_by_id.items():
            raw = lo_sums.get(str(lo_id))
            if raw is None or profile.criterion_max_points <= 0:
                lo_attainment[profile.lo.code] = None
            else:
                lo_attainment[profile.lo.code] = round_score(raw / profile.criterion_max_points * Decimal("10"))
        rows.append(
            StudentGradeRow(
                user_id=student.user_id,
                user_code=student.user_code or "",
                full_name=student.full_name,
                email=student.email,
                group_scores=group_scores,
                total_score=conversion.score10,
                letter_grade=conversion.letter,
                scale4=conversion.scale4,
                hurdle_failed=hurdle_failed,
                missing=missing,
                unconfigured=unconfigured,
                lo_attainment=lo_attainment,
            )
        )
    group_names = [g["name"] for g in groups.values()]
    return group_names, rows
