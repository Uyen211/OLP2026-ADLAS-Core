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

from decimal import Decimal

import pytest

from app.modules.gradebook.calculation import (
    ColumnInput,
    GradeCalculationError,
    GroupInput,
    calculate_final_grade,
    letter_and_gpa,
    round_score,
)


def col(key, score, *, maximum="10", weight=None, multiplier=None, factor="1"):
    return ColumnInput(key, Decimal(maximum), None if score is None else Decimal(score),
                       None if weight is None else Decimal(weight),
                       None if multiplier is None else Decimal(multiplier), Decimal(factor))


def group(key, scope, weight, columns, *, mode="EQUAL", drop=0, hurdle=False, hurdle_min="4"):
    return GroupInput(key, scope, Decimal(weight), mode, columns, drop, hurdle, Decimal(hurdle_min))


def test_rounding_and_tt08_thresholds():
    assert round_score("7.455") == Decimal("7.46")
    assert round_score("7.454") == Decimal("7.45")
    assert letter_and_gpa(Decimal("8.5")) == ("A", Decimal("4.0"), True)


def test_equal_drop_lowest_and_missing_source_never_becomes_an_official_zero():
    result = calculate_final_grade([
        group("p", "PROCESS", "100", [col("a", "9"), col("b", "2"), col("c", None)], drop=1)
    ])
    # The missing score is dropped for evidence, provisional total is computed, and official letter/GPA stay None.
    assert result.total_score_10 == Decimal("5.5")
    assert result.letter_grade is None and result.gpa_4 is None
    assert result.is_provisional and result.missing_columns_count == 1
    assert result.groups[0].dropped_column_ids == ("c",)


def test_custom_and_multiplier_modes_normalize_raw_scores():
    custom = calculate_final_grade([
        group("p", "PROCESS", "100", [
            col("a", "8", maximum="20", weight="25"), col("b", "10", weight="75")
        ], mode="CUSTOM")
    ])
    assert custom.total_score_10 == Decimal("8.5")

    multiplier = calculate_final_grade([
        group("p", "PROCESS", "100", [
            col("a", "6", multiplier="1"), col("b", "9", multiplier="2")
        ], mode="MULTIPLIER")
    ])
    assert multiplier.total_score_10 == Decimal("8.0")


def test_hurdle_and_exam_ban_force_failure():
    hurdle = calculate_final_grade([
        group("p", "PROCESS", "60", [col("p1", "10")]),
        group("f", "FINAL", "40", [col("f1", "3.9")], hurdle=True),
    ])
    assert hurdle.total_score_10 == Decimal("7.56")
    assert hurdle.letter_grade == "F" and hurdle.gpa_4 == Decimal("0")
    assert hurdle.hurdle_failed and not hurdle.is_passed

    banned = calculate_final_grade([
        group("p", "PROCESS", "60", [col("p1", "9")]),
        group("f", "FINAL", "40", [col("f1", "10")], hurdle=True),
    ], exam_banned=True)
    assert banned.final_score_10 == Decimal("0.0")
    assert banned.exam_banned and banned.hurdle_failed


def test_four_category_total_and_category_evidence():
    result = calculate_final_grade(
        [
            group("assignments", "assignments", "100", [col("a", "8")]),
            group("attendance", "attendance", "100", [col("b", "9")]),
            group("midterm", "midterm", "100", [col("c", "7")]),
            group("final", "final", "100", [col("d", "8")]),
        ],
        category_weights={"assignments": 30, "attendance": 10, "final": 40, "midterm": 20},
    )
    assert result.category_scores_10 == {
        "assignments": Decimal("8.0"), "attendance": Decimal("9.0"),
        "final": Decimal("8.0"), "midterm": Decimal("7.0"),
    }
    assert result.category_contributions == {
        "assignments": Decimal("2.400"), "attendance": Decimal("0.900"),
        "final": Decimal("3.200"), "midterm": Decimal("1.400"),
    }
    assert result.total_score_10 == Decimal("7.9")


def test_category_weights_must_sum_to_one_hundred():
    with pytest.raises(GradeCalculationError, match="Tổng trọng số bốn category"):
        calculate_final_grade(
            [group("assignments", "assignments", "100", [col("a", "8")])],
            category_weights={"assignments": 30, "attendance": 10, "final": 40, "midterm": 19},
        )


def test_invalid_scores_or_custom_weights_fail_closed():
    with pytest.raises(GradeCalculationError):
        calculate_final_grade([group("p", "PROCESS", "100", [col("a", "10.01")])])
    with pytest.raises(GradeCalculationError):
        calculate_final_grade([group("p", "PROCESS", "100", [
            col("a", "8", weight="40"), col("b", "7", weight="40")
        ], mode="CUSTOM")])
