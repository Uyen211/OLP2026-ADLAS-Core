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

from decimal import Decimal
from types import SimpleNamespace
from fastapi import HTTPException
import pytest

from app.modules.gradebook.service import GradebookService


def group(group_id="g1", mode="EQUAL", weight=100, category="assignments"):
    return SimpleNamespace(id=group_id, is_active=True, distribution_mode=mode, weight_percent=weight, drop_lowest_count=0, category_key=category, category_scope=category)


def column(group_id="g1", *, weight=None, multiplier=None, active=True):
    return SimpleNamespace(group_id=group_id, is_active=active, weight_within_group=weight, multiplier=multiplier)


def test_equal_group_needs_at_least_one_active_column():
    assert not GradebookService._subweights_ready([group()], [])
    assert GradebookService._subweights_ready([group()], [column()])


def test_custom_group_requires_complete_internal_allocation():
    configured = group(mode="CUSTOM")
    assert not GradebookService._subweights_ready([configured], [column(weight=Decimal("60"))])
    assert GradebookService._subweights_ready(
        [configured], [column(weight=Decimal("60")), column(weight=Decimal("40"))]
    )


def test_multiplier_group_requires_positive_weight_for_each_active_column():
    configured = group(mode="MULTIPLIER")
    assert not GradebookService._subweights_ready([configured], [column(multiplier=None)])
    assert GradebookService._subweights_ready([configured], [column(multiplier=Decimal("2"))])


def test_archived_columns_do_not_break_custom_allocation():
    configured = group(mode="CUSTOM")
    columns = [column(weight=Decimal("100")), column(weight=None, active=False)]
    assert GradebookService._subweights_ready([configured], columns)


def test_calculation_requires_exactly_one_hundred_percent():
    categories = [
        SimpleNamespace(category_key=key, weight_percent=100 if key == "assignments" else 0, is_active=True)
        for key in ("assignments", "attendance", "final", "midterm")
    ]
    with pytest.raises(HTTPException) as error:
        GradebookService._ensure_ready(categories, [group(weight=80)], [column()])
    assert error.value.status_code == 409
    assert error.value.detail["code"] == "E-GB-100"
