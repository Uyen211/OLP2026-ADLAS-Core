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

"""Independent golden vectors for the Gradebook calculation contract."""

from decimal import Decimal

import pytest

from app.modules.gradebook.calculation import (
    ColumnInput,
    GradeCalculationError,
    GroupInput,
    calculate_final_grade,
)


def column(
    column_id: str,
    score: str | None,
    *,
    maximum: str = "10",
    weight: str | None = None,
    multiplier: str | None = None,
) -> ColumnInput:
    return ColumnInput(
        column_id=column_id,
        max_points=Decimal(maximum),
        score=None if score is None else Decimal(score),
        weight_within_group=None if weight is None else Decimal(weight),
        multiplier=None if multiplier is None else Decimal(multiplier),
    )


def group(
    group_id: str,
    scope: str,
    weight: str,
    columns: list[ColumnInput],
    *,
    mode: str = "EQUAL",
    drop_lowest: int = 0,
    hurdle: bool = False,
    hurdle_min: str = "4.0",
) -> GroupInput:
    return GroupInput(
        group_id=group_id,
        category_scope=scope,
        weight_percent=Decimal(weight),
        distribution_mode=mode,
        columns=columns,
        drop_lowest_count=drop_lowest,
        is_hurdle=hurdle,
        hurdle_min_score=Decimal(hurdle_min),
    )


@pytest.mark.parametrize(
    ("groups", "expected_total"),
    [
        pytest.param(
            [group("p", "PROCESS", "100", [column("a", "8"), column("b", "6")])],
            "7.0",
            id="equal-average",
        ),
        pytest.param(
            [
                group(
                    "p",
                    "PROCESS",
                    "100",
                    [column("a", "8", weight="25"), column("b", "10", weight="75")],
                    mode="CUSTOM",
                )
            ],
            "9.5",
            id="custom-weights",
        ),
        pytest.param(
            [
                group(
                    "p",
                    "PROCESS",
                    "100",
                    [column("a", "6", multiplier="1"), column("b", "9", multiplier="2")],
                    mode="MULTIPLIER",
                )
            ],
            "8.0",
            id="multiplier-weights",
        ),
        pytest.param(
            [group("p", "PROCESS", "100", [column("a", "16", maximum="20")])],
            "8.0",
            id="normalize-non-ten-maximum",
        ),
        pytest.param(
            [
                group("p", "PROCESS", "60", [column("p1", "8")]),
                group("f", "FINAL", "40", [column("f1", "7")]),
            ],
            "7.6",
            id="process-final-weighting",
        ),
        pytest.param(
            [group("p", "PROCESS", "100", [column("a", "9"), column("b", "2")], drop_lowest=1)],
            "9.0",
            id="drop-lowest",
        ),
    ],
)
def test_golden_total_score_vectors(groups: list[GroupInput], expected_total: str) -> None:
    result = calculate_final_grade(groups)

    assert result.total_score_10 == Decimal(expected_total)


def test_breakdown_exposes_raw_normalized_weight_and_contribution() -> None:
    result = calculate_final_grade(
        [
            group(
                "p",
                "PROCESS",
                "60",
                [column("a", "16", maximum="20"), column("b", "6")],
            ),
            group("f", "FINAL", "40", [column("f1", "7")]),
        ]
    )

    process = result.groups[0]
    assert process.score_10 == Decimal("7.0")
    assert process.contribution_to_total == Decimal("4.20")
    assert process.columns[0].raw_score == Decimal("16")
    assert process.columns[0].max_points == Decimal("20")
    assert process.columns[0].normalized_score_10 == Decimal("8")
    assert process.columns[0].effective_weight_percent == Decimal("50")
    assert process.columns[0].contribution_to_group == Decimal("4")
    assert process.columns[1].normalized_score_10 == Decimal("6")
    assert process.columns[1].contribution_to_group == Decimal("3")


def test_breakdown_marks_dropped_column_and_preserves_provisional_evidence() -> None:
    result = calculate_final_grade(
        [
            group(
                "p",
                "PROCESS",
                "100",
                [column("a", "9"), column("b", "2"), column("c", None)],
                drop_lowest=1,
            )
        ]
    )

    evidence = {item.column_id: item for item in result.groups[0].columns}
    assert evidence["c"].is_dropped is True
    assert evidence["c"].is_missing is True
    assert evidence["c"].raw_score is None
    assert evidence["c"].effective_weight_percent == Decimal("0")
    assert evidence["a"].effective_weight_percent == Decimal("50")
    assert evidence["b"].effective_weight_percent == Decimal("50")


def test_hurdle_failure_preserves_numeric_total_and_forces_f() -> None:
    result = calculate_final_grade(
        [
            group("p", "PROCESS", "60", [column("p1", "10")]),
            group("f", "FINAL", "40", [column("f1", "3.9")], hurdle=True),
        ]
    )

    assert result.total_score_10 == Decimal("7.6")
    assert result.hurdle_failed is True
    assert result.letter_grade == "F"
    assert result.gpa_4 == Decimal("0")
    assert result.is_passed is False


def test_missing_column_remains_provisional_when_dropped() -> None:
    result = calculate_final_grade(
        [
            group(
                "p",
                "PROCESS",
                "100",
                [column("a", "9"), column("b", "2"), column("c", None)],
                drop_lowest=1,
            )
        ]
    )

    assert result.groups[0].dropped_column_ids == ("c",)
    assert result.groups[0].missing_count == 1
    assert result.missing_columns_count == 1
    assert result.is_provisional is True


@pytest.mark.parametrize(
    ("scores", "expected"),
    [(('7.45',), "7.5"), (('7.44',), "7.4")],
    ids=("half-up-boundary", "below-half-boundary"),
)
def test_golden_rounding_vectors(scores: tuple[str], expected: str) -> None:
    result = calculate_final_grade(
        [group("p", "PROCESS", "100", [column("a", scores[0])])]
    )

    assert result.total_score_10 == Decimal(expected)


@pytest.mark.parametrize(
    "groups",
    [
        [group("p", "PROCESS", "100", [column("a", "10.01")])],
        [
            group(
                "p",
                "PROCESS",
                "100",
                [column("a", "8", weight="40"), column("b", "7", weight="59.99")],
                mode="CUSTOM",
            )
        ],
        [group("p", "PROCESS", "99", [column("a", "8")])],
    ],
    ids=("score-over-maximum", "custom-weights-not-100", "group-weights-not-100"),
)
def test_invalid_golden_inputs_fail_closed(groups: list[GroupInput]) -> None:
    with pytest.raises(GradeCalculationError):
        calculate_final_grade(groups)
