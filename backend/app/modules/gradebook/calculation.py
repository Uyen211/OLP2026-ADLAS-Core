# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Pure, deterministic grade calculations. No ORM, database, or API dependencies."""

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Mapping, Optional, Sequence

ZERO = Decimal("0")
TEN = Decimal("10")
ONE_DECIMAL = Decimal("0.01")
TWO_DECIMALS = Decimal("0.01")


class GradeCalculationError(ValueError):
    """Raised when a grade structure or score violates the calculation contract."""


def decimal_value(value: Decimal | int | str) -> Decimal:
    """Convert supported inputs without passing through binary floating point."""
    try:
        result = Decimal(str(value))
    except Exception as exc:
        raise GradeCalculationError("Điểm phải là số thập phân hợp lệ.") from exc
    if not result.is_finite():
        raise GradeCalculationError("Điểm phải là số hữu hạn.")
    return result


def round_score(value: Decimal | int | str) -> Decimal:
    return decimal_value(value).quantize(ONE_DECIMAL, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class ColumnInput:
    column_id: str
    max_points: Decimal
    score: Optional[Decimal]
    weight_within_group: Optional[Decimal] = None
    multiplier: Optional[Decimal] = None
    peer_factor: Decimal = Decimal("1")


@dataclass(frozen=True)
class GroupInput:
    group_id: str
    category_scope: str
    weight_percent: Decimal
    distribution_mode: str
    columns: Sequence[ColumnInput]
    drop_lowest_count: int = 0
    is_hurdle: bool = False
    hurdle_min_score: Decimal = Decimal("4.0")


@dataclass(frozen=True)
class ColumnResult:
    column_id: str
    raw_score: Optional[Decimal]
    max_points: Decimal
    normalized_score_10: Decimal
    peer_factor: Decimal
    effective_weight_percent: Decimal
    contribution_to_group: Decimal
    is_missing: bool
    is_dropped: bool


@dataclass(frozen=True)
class GroupResult:
    group_id: str
    score_10: Optional[Decimal]
    missing_count: int
    dropped_column_ids: tuple[str, ...]
    hurdle_failed: bool
    contribution_to_total: Decimal
    columns: tuple[ColumnResult, ...]


@dataclass(frozen=True)
class CalculationResult:
    category_scores_10: Mapping[str, Optional[Decimal]]
    category_contributions: Mapping[str, Decimal]
    process_score_10: Optional[Decimal]
    final_score_10: Optional[Decimal]
    total_score_10: Optional[Decimal]
    letter_grade: Optional[str]
    gpa_4: Optional[Decimal]
    is_passed: Optional[bool]
    hurdle_failed: bool
    exam_banned: bool
    is_provisional: bool
    missing_columns_count: int
    groups: tuple[GroupResult, ...]


def _normalized(column: ColumnInput) -> Decimal:
    maximum = decimal_value(column.max_points)
    score = ZERO if column.score is None else decimal_value(column.score)
    factor = decimal_value(column.peer_factor)
    if maximum <= ZERO:
        raise GradeCalculationError("max_points phải lớn hơn 0.")
    if score < ZERO or score > maximum:
        raise GradeCalculationError(f"Điểm cột {column.column_id} nằm ngoài thang điểm.")
    if factor < ZERO:
        raise GradeCalculationError("peer_factor không được âm.")
    result = score / maximum * TEN * factor
    if result < ZERO or result > TEN:
        raise GradeCalculationError(f"Điểm chuẩn hóa cột {column.column_id} vượt thang 10.")
    return result


def _group_score(group: GroupInput) -> tuple[Optional[Decimal], tuple[str, ...], tuple[ColumnResult, ...]]:
    columns = list(group.columns)
    if not columns:
        return None, (), ()
    mode = group.distribution_mode.upper()
    if mode not in {"EQUAL", "CUSTOM", "MULTIPLIER"}:
        raise GradeCalculationError(f"Mode không hợp lệ: {group.distribution_mode}.")
    if group.drop_lowest_count < 0:
        raise GradeCalculationError("drop_lowest_count không được âm.")
    if mode == "CUSTOM" and group.drop_lowest_count:
        raise GradeCalculationError("CUSTOM không thể dùng đồng thời với drop-lowest.")

    values = {col.column_id: _normalized(col) for col in columns}
    # Per UC, an ungraded column contributes provisional zero and is visibly flagged.
    dropped: tuple[str, ...] = ()
    if mode != "CUSTOM" and group.drop_lowest_count and len(columns) > 1:
        drop_count = min(group.drop_lowest_count, len(columns) - 1)
        ordered = sorted(columns, key=lambda col: (values[col.column_id], col.column_id))
        dropped = tuple(col.column_id for col in ordered[:drop_count])
        columns = [col for col in columns if col.column_id not in set(dropped)]

    if mode == "CUSTOM":
        weights = [decimal_value(col.weight_within_group or ZERO) for col in columns]
        if any(weight <= ZERO for weight in weights) or sum(weights, ZERO) != Decimal("100"):
            raise GradeCalculationError(
                "Nhóm điểm tùy chỉnh (CUSTOM) cần có tỷ trọng > 0% cho mỗi cột và tổng tỷ trọng trong nhóm phải bằng đúng 100%. Vui lòng vào Sổ điểm để điều chỉnh lại."
            )
        value = sum((values[col.column_id] * weight / Decimal("100") for col, weight in zip(columns, weights)), ZERO)
    elif mode == "MULTIPLIER":
        weights = [decimal_value(col.multiplier or ZERO) for col in columns]
        if any(weight <= ZERO for weight in weights):
            raise GradeCalculationError("MULTIPLIER cần hệ số dương cho mọi cột.")
        denominator = sum(weights, ZERO)
        value = sum((values[col.column_id] * weight for col, weight in zip(columns, weights)), ZERO) / denominator
    else:
        value = sum((values[col.column_id] for col in columns), ZERO) / Decimal(len(columns))
    included_columns = [column for column in columns if column.column_id not in set(dropped)]
    if mode == "CUSTOM":
        effective_weights = {column.column_id: decimal_value(column.weight_within_group or ZERO) for column in included_columns}
    elif mode == "MULTIPLIER":
        denominator = sum((decimal_value(column.multiplier or ZERO) for column in included_columns), ZERO)
        effective_weights = {
            column.column_id: decimal_value(column.multiplier or ZERO) / denominator * Decimal("100")
            for column in included_columns
        }
    else:
        equal_weight = Decimal("100") / Decimal(len(included_columns))
        effective_weights = {column.column_id: equal_weight for column in included_columns}

    dropped_ids = set(dropped)
    column_results = tuple(
        ColumnResult(
            column_id=column.column_id,
            raw_score=None if column.score is None else decimal_value(column.score),
            max_points=decimal_value(column.max_points),
            normalized_score_10=values[column.column_id],
            peer_factor=decimal_value(column.peer_factor),
            effective_weight_percent=effective_weights.get(column.column_id, ZERO),
            contribution_to_group=(values[column.column_id] * effective_weights.get(column.column_id, ZERO) / Decimal("100")),
            is_missing=column.score is None,
            is_dropped=column.column_id in dropped_ids,
        )
        for column in group.columns
    )
    has_any_score = any(column.score is not None for column in group.columns)
    score = round_score(value) if has_any_score else None
    return score, dropped, column_results


def _canonical_category(value: str) -> str:
    legacy = {"PROCESS": "assignments", "FINAL": "final"}
    category = legacy.get(value.upper(), value.lower())
    if category not in {"assignments", "attendance", "final", "midterm"}:
        raise GradeCalculationError(f"Category không hợp lệ: {value}.")
    return category


def letter_and_gpa(score: Decimal) -> tuple[str, Decimal, bool]:
    thresholds = (
        (Decimal("8.5"), "A", Decimal("4.0")),
        (Decimal("8.0"), "B+", Decimal("3.5")),
        (Decimal("7.0"), "B", Decimal("3.0")),
        (Decimal("6.5"), "C+", Decimal("2.5")),
        (Decimal("5.5"), "C", Decimal("2.0")),
        (Decimal("5.0"), "D+", Decimal("1.5")),
        (Decimal("4.0"), "D", Decimal("1.0")),
    )
    for threshold, letter, gpa in thresholds:
        if score >= threshold:
            return letter, gpa, True
    return "F", ZERO, False


def calculate_final_grade(
    groups: Sequence[GroupInput],
    *,
    category_weights: Optional[Mapping[str, Decimal | int | str]] = None,
    exam_banned: bool = False,
) -> CalculationResult:
    """Calculate category, course total, and TT08 outputs for one student."""
    group_inputs = {group.group_id: group for group in groups}
    if len(group_inputs) != len(groups):
        raise GradeCalculationError("group_id bị trùng.")
    group_weights: dict[str, Decimal] = {}
    category_group_totals: dict[str, Decimal] = {}
    for group in groups:
        category = _canonical_category(group.category_scope)
        weight = decimal_value(group.weight_percent)
        if weight < ZERO:
            raise GradeCalculationError("Trọng số nhóm không được âm.")
        group_weights[group.group_id] = weight
        category_group_totals[category] = category_group_totals.get(category, ZERO) + weight

    if category_weights is None:
        # Compatibility for pure calculator callers: infer category weights from
        # old course-wide group weights while preserving their aggregate result.
        if sum(group_weights.values(), ZERO) != Decimal("100"):
            raise GradeCalculationError("Tổng trọng số nhóm phải đúng 100%.")
        normalized_category_weights = dict(category_group_totals)
        legacy_group_totals = dict(category_group_totals)
        for category, total in legacy_group_totals.items():
            if total:
                for group in groups:
                    if _canonical_category(group.category_scope) == category:
                        group_weights[group.group_id] = group_weights[group.group_id] / total * Decimal("100")
                category_group_totals[category] = Decimal("100")
    else:
        normalized_category_weights = {
            _canonical_category(category): decimal_value(weight)
            for category, weight in category_weights.items()
        }
        if set(normalized_category_weights) != {"assignments", "attendance", "final", "midterm"}:
            raise GradeCalculationError("Cần cấu hình đủ bốn category điểm.")
        if any(weight < ZERO or weight > Decimal("100") for weight in normalized_category_weights.values()):
            raise GradeCalculationError("Trọng số category phải nằm trong khoảng 0–100%.")
        if sum(normalized_category_weights.values(), ZERO) != Decimal("100"):
            raise GradeCalculationError("Tổng trọng số bốn category phải đúng 100%.")
    for category, total in category_group_totals.items():
        if total != Decimal("100"):
            raise GradeCalculationError(f"Tổng trọng số nhóm trong category {category} phải đúng 100%.")
    for category, weight in normalized_category_weights.items():
        if weight > ZERO and category_group_totals.get(category, ZERO) != Decimal("100"):
            raise GradeCalculationError(f"Category {category} có trọng số nhưng chưa có group đủ 100%.")
    column_ids = [column.column_id for group in groups for column in group.columns]
    if len(column_ids) != len(set(column_ids)):
        raise GradeCalculationError("column_id bị lặp trong cấu trúc điểm.")

    results: list[GroupResult] = []
    missing_count = 0
    for group in groups:
        score, dropped, column_results = _group_score(group)
        missing = sum(column.score is None for column in group.columns)
        missing_count += missing
        failed = bool(group.is_hurdle and score is not None and score < decimal_value(group.hurdle_min_score))
        # Exam ban forces a FINAL group to zero unless it was explicitly lifted upstream.
        if exam_banned and _canonical_category(group.category_scope) == "final":
            score = ZERO
            failed = bool(group.is_hurdle and score < decimal_value(group.hurdle_min_score))
        category = _canonical_category(group.category_scope)
        category_weight = normalized_category_weights.get(category, ZERO)
        group_contribution = (
            ZERO if score is None else
            score * group_weights[group.group_id] / Decimal("100") * category_weight / Decimal("100")
        )
        results.append(GroupResult(group.group_id, score, missing, dropped, failed, group_contribution, column_results))

    result_by_id = {item.group_id: item for item in results}
    category_scores: dict[str, Optional[Decimal]] = {}
    category_contributions: dict[str, Decimal] = {}
    for category, category_weight in normalized_category_weights.items():
        members = [group for group in groups if _canonical_category(group.category_scope) == category]
        if not members:
            category_scores[category] = None
            category_contributions[category] = ZERO
            continue
        if any(result_by_id[group.group_id].score_10 is None for group in members if group_weights[group.group_id] > ZERO):
            category_score = None
        else:
            category_score = round_score(sum(
                (result_by_id[group.group_id].score_10 * group_weights[group.group_id] / Decimal("100")
                 for group in members if result_by_id[group.group_id].score_10 is not None), ZERO
            ))
        category_scores[category] = category_score
        category_contributions[category] = (
            ZERO if category_score is None else category_score * category_weight / Decimal("100")
        )

    process_categories = ("assignments", "attendance", "midterm")
    process_weight = sum((normalized_category_weights.get(key, ZERO) for key in process_categories), ZERO)
    process = None if process_weight == ZERO or any(
        category_scores.get(key) is None and normalized_category_weights.get(key, ZERO) > ZERO
        for key in process_categories
    ) else round_score(sum(
        (category_scores[key] * normalized_category_weights[key] / process_weight
         for key in process_categories if category_scores.get(key) is not None), ZERO
    ))
    final = category_scores.get("final")
    missing_required_category = any(
        category_weight > ZERO and category_scores.get(category) is None
        for category, category_weight in normalized_category_weights.items()
    )
    weighted = sum(category_contributions.values(), ZERO)
    total = round_score(weighted) if groups and any(v is not None for v in category_scores.values()) else None
    hurdle_failed = any(item.hurdle_failed for item in results)
    if total is None or missing_count > 0 or missing_required_category:
        letter = gpa = passed = None
    else:
        letter, gpa, passed = letter_and_gpa(total)
        if hurdle_failed:
            letter, gpa, passed = "F", ZERO, False
    return CalculationResult(
        category_scores_10=category_scores,
        category_contributions=category_contributions,
        process_score_10=process,
        final_score_10=final,
        total_score_10=total,
        letter_grade=letter,
        gpa_4=gpa,
        is_passed=passed,
        hurdle_failed=hurdle_failed,
        exam_banned=exam_banned,
        is_provisional=missing_count > 0 or missing_required_category,
        missing_columns_count=missing_count,
        groups=tuple(results),
    )


def calculate_provisional_category_scores(groups: Sequence[GroupInput]) -> dict[str, Optional[Decimal]]:
    """Compute partial category scores weighted by full group structure (ungraded columns count as 0)."""
    by_category: dict[str, list[tuple[Decimal, Decimal]]] = {}
    for group in groups:
        graded = [col for col in group.columns if col.score is not None and decimal_value(col.max_points) > ZERO]
        if not graded:
            continue
        mode = group.distribution_mode.upper()
        norms = [_normalized(col) for col in graded]
        if mode == "CUSTOM" and all(col.weight_within_group is not None and decimal_value(col.weight_within_group) > ZERO for col in graded):
            w_list = [decimal_value(col.weight_within_group or ZERO) for col in graded]
            total_group_w = sum((decimal_value(c.weight_within_group or ZERO) for c in group.columns), ZERO)
            denom = total_group_w if total_group_w > Decimal("100") else Decimal("100")
            grp_score = sum((n * w for n, w in zip(norms, w_list)), ZERO) / denom
        elif mode == "MULTIPLIER" and all(col.multiplier is not None and decimal_value(col.multiplier) > ZERO for col in group.columns):
            total_mult = sum((decimal_value(c.multiplier or ZERO) for c in group.columns), ZERO)
            m_list = [decimal_value(col.multiplier or ZERO) for col in graded]
            grp_score = sum((n * m for n, m in zip(norms, m_list)), ZERO) / total_mult
        else:
            grp_score = sum(norms, ZERO) / Decimal(len(group.columns))
        cat = _canonical_category(group.category_scope)
        by_category.setdefault(cat, []).append((grp_score, decimal_value(group.weight_percent)))

    scores: dict[str, Optional[Decimal]] = {c: None for c in ("assignments", "attendance", "midterm", "final")}
    for cat, pairs in by_category.items():
        w_sum = sum((w for _, w in pairs if w > ZERO), ZERO)
        if w_sum > ZERO:
            val = sum((s * w for s, w in pairs if w > ZERO), ZERO) / w_sum
        else:
            val = sum((s for s, _ in pairs), ZERO) / Decimal(len(pairs))
        scores[cat] = round_score(val)
    return scores
