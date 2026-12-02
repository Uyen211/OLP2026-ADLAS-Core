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

"""Contract guard tests for TV2 integration alongside TV1 and TV3."""

from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
import uuid

import pytest

from app.modules.course.lo_references import lo_reference_registry
from app.modules.examination import public_api as _exam_public  # noqa: F401
from app.modules.learning import public_api as _learning_public  # noqa: F401
from app.modules.gradebook.services.student_published_grades import fetch_student_published_grades
from app.modules.system.storage_service import StorageAdminService


def test_examination_lo_hook_preserved() -> None:
    """BR-LO-01 examination hook must remain registered after TV2 integration."""
    assert "examination" in lo_reference_registry._checkers
    assert "assessment" in lo_reference_registry._checkers
    assert "learning_materials" in lo_reference_registry._checkers


@pytest.mark.asyncio
async def test_student_dashboard_reads_direct_official_grade_and_regraded_exam() -> None:
    """Direct official_score (without published_score) and regraded exam attempt_id fallback must resolve."""
    col_id = uuid.uuid4()
    quiz_id = uuid.uuid4()
    student_id = uuid.uuid4()
    adjustment_ref = uuid.uuid4()
    fallback_attempt_id = uuid.uuid4()

    column = SimpleNamespace(
        id=col_id,
        title="Midterm Exam",
        item_type="EXAMINATION",
        item_id=quiz_id,
        max_points=Decimal("10.00"),
        is_muted=False,
    )
    group = SimpleNamespace(group_name="Giữa kỳ")
    grade = SimpleNamespace(
        published_score=None,
        official_score=Decimal("8.50"),
        published_feedback=None,
        instructor_feedback="Good",
        published_rubric_scores=None,
        rubric_scores=None,
        published_at=None,
        graded_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
        submission_id=None,
        published_attempt_id=None,
        source_ref=adjustment_ref,
    )

    main_res = MagicMock()
    main_res.all.return_value = [(column, group, grade)]
    is_sub_res = MagicMock()
    is_sub_res.scalar_one_or_none.return_value = None  # source_ref is not a QuizSubmission
    fallback_res = MagicMock()
    fallback_res.scalar_one_or_none.return_value = fallback_attempt_id

    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[main_res, is_sub_res, fallback_res])

    items = await fetch_student_published_grades(db, uuid.uuid4(), student_id)
    assert len(items) == 1
    assert items[0]["score"] == Decimal("8.50")
    assert items[0]["feedback"] == "Good"
    assert items[0]["attempt_id"] == fallback_attempt_id


@pytest.mark.asyncio
async def test_storage_orphan_scan_protects_learning_materials() -> None:
    """StorageAdminService._referenced_storage_keys must include learning.learning_materials.file_url."""
    res = MagicMock()
    res.__iter__ = lambda self: iter([SimpleNamespace(key="materials/abc-lecture.pdf")])
    db = AsyncMock()
    db.execute = AsyncMock(return_value=res)

    keys = await StorageAdminService(db)._referenced_storage_keys()
    assert "materials/abc-lecture.pdf" in keys
    sql_text = str(db.execute.call_args.args[0])
    assert "learning.learning_materials" in sql_text
