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

"""Regression tests covering real-world Gradebook, Reporting, Submission, and Repomix bugs."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import types
from unittest.mock import AsyncMock, MagicMock, patch
import uuid

import pytest

from app.modules.analytics.reporting.calculator import compute_student_rows
from app.modules.analytics.reporting.data_provider import (
    CourseGradeMatrixDTO,
    GradeCellDTO,
    GradeColumnDTO,
)
from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder
from app.modules.assessment.schemas import AIDisclosureSchema, SubmissionArtifactInput, SubmissionCreateRequest
from app.modules.assessment.services.submission_create_service import SubmissionCreateMixin
from app.modules.gradebook.calculation import (
    ColumnInput,
    GroupInput,
    calculate_provisional_category_scores,
)


def test_provisional_category_scores_respects_custom_weights_and_incomplete_structure():
    groups = [
        GroupInput(
            group_id="g-assign",
            category_scope="assignments",
            weight_percent=Decimal("30"),
            distribution_mode="CUSTOM",
            columns=[
                ColumnInput("c1", Decimal("10"), Decimal("10"), weight_within_group=Decimal("30")),
                ColumnInput("c2", Decimal("10"), Decimal("5"), weight_within_group=Decimal("70")),
            ],
        ),
        GroupInput(
            group_id="g-final",
            category_scope="final",
            weight_percent=Decimal("40"),
            distribution_mode="EQUAL",
            columns=[],
        ),
    ]
    scores = calculate_provisional_category_scores(groups)
    assert scores["assignments"] == Decimal("6.5")
    assert scores["final"] is None
    assert scores["attendance"] is None


def test_provisional_category_scores_handles_multiplier_mode():
    groups = [
        GroupInput(
            group_id="g-mid",
            category_scope="midterm",
            weight_percent=Decimal("20"),
            distribution_mode="MULTIPLIER",
            columns=[
                ColumnInput("c1", Decimal("10"), Decimal("4"), multiplier=Decimal("1")),
                ColumnInput("c2", Decimal("10"), Decimal("10"), multiplier=Decimal("2")),
            ],
        )
    ]
    scores = calculate_provisional_category_scores(groups)
    assert scores["midterm"] == Decimal("8.0")


def test_reporting_calculator_does_not_crash_on_incomplete_custom_weights():
    course_id = uuid.uuid4()
    group_id = uuid.uuid4()
    col_id = uuid.uuid4()
    stu_id = uuid.uuid4()
    matrix = CourseGradeMatrixDTO(
        course_id=course_id,
        calculation_version=1,
        columns=[
            GradeColumnDTO(
                column_id=col_id,
                group_id=group_id,
                group_name="Bài tập",
                weight_percent=Decimal("100"),
                title="BT 1",
                max_points=Decimal("10"),
                is_hurdle=False,
                hurdle_min_score=None,
            )
        ],
        students=[types.SimpleNamespace(user_id=stu_id, user_code="SV01", full_name="Nguyen Van A", email="a@test.local")],
        cells=[GradeCellDTO(column_id=col_id, user_id=stu_id, official_score=Decimal("8.5"), rubric_scores=None)],
    )
    _, rows = compute_student_rows(
        matrix,
        [],
        category_weights={"assignments": Decimal("30"), "attendance": Decimal("10"), "midterm": Decimal("20"), "final": Decimal("0")},
        group_meta={group_id: {"category_key": "assignments", "distribution_mode": "CUSTOM", "drop_lowest_count": 0}},
        column_meta={col_id: {"weight_within_group": Decimal("30"), "multiplier": None}},
    )
    assert len(rows) == 1
    assert rows[0].group_scores["Bài tập"] == Decimal("8.5")
    assert rows[0].missing is True


@pytest.mark.asyncio
async def test_github_link_submission_triggers_snapshot_and_allows_zero_ai_without_description():
    assignment_id = uuid.uuid4()
    course_id = uuid.uuid4()
    user_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    assignment = types.SimpleNamespace(
        id=assignment_id,
        course_id=course_id,
        title="GitHub Project",
        instructions="Test",
        is_published=True,
        is_group_assignment=False,
        submission_schedule_mode="SINGLE",
        submission_type="HYBRID",
        allowed_extensions=".zip,.pdf",
        max_file_size_mb=25,
        max_points=10,
        late_penalty_percent=5,
        available_from=None,
        due_date=now + timedelta(days=3),
        until_date=now + timedelta(days=5),
        ai_policy_level="YELLOW",
        is_viva_required=False,
        viva_question_count=3,
        viva_difficulty="MEDIUM",
        max_attempts=None,
        course=types.SimpleNamespace(name="Course"),
    )

    db = AsyncMock()
    db.add = MagicMock()
    exec_assign = MagicMock()
    exec_assign.scalar_one_or_none.return_value = assignment
    exec_none = MagicMock()
    exec_none.scalar_one_or_none.return_value = None
    db.execute = AsyncMock(side_effect=[exec_assign, exec_none, exec_none])
    db.scalar = AsyncMock(return_value=None)

    mixin = SubmissionCreateMixin()
    mixin._get_user_course_role = AsyncMock(return_value="STUDENT")
    mixin._finalize_submission_viva = AsyncMock(return_value="OK")

    snapshot_obj = types.SimpleNamespace(
        repo_url="https://github.com/org/repo",
        commit_sha="abc123def456",
        file_path="/tmp/snap.zip",
        byte_size=1024,
        sha256_checksum="deadbeef",
    )

    payload = SubmissionCreateRequest(
        project_title="GitHub Repomix Test",
        git_repo_url="https://github.com/org/repo",
        artifacts=[SubmissionArtifactInput(artifact_type="LINK", url="https://github.com/org/repo")],
        ai_disclosure=AIDisclosureSchema(self_contribution_pct=100, tools_used=[], usage_description=""),
        is_pledge_signed=True,
    )

    with patch("app.modules.assessment.repository.AssessmentRepository.has_pledge", AsyncMock(return_value=True)), \
         patch("app.modules.assessment.services.submission_create_service.create_github_snapshot", AsyncMock(return_value=snapshot_obj)) as snap_mock:
        res = await mixin.create_submission(db, assignment_id, user_id, payload)

    assert res == "OK"
    snap_mock.assert_awaited_once()


@pytest.mark.asyncio
async def test_digest_builder_falls_back_to_local_zip_when_git_clone_fails(tmp_path):
    zip_path = tmp_path / "snap.zip"
    import zipfile
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.writestr("main.py", "print('hello')")

    repomix = MagicMock()
    repomix.pack_source_code = AsyncMock(side_effect=[
        {"success": True, "file_count": 1, "estimated_tokens": 10, "packed_xml": "<repository/>", "source": "in_process_fallback"},
        {"success": True, "file_count": 1, "estimated_tokens": 50, "packed_xml": "<file path='main.py'>print('hello')</file>", "source": "in_process_fallback"},
    ])
    ai = MagicMock()
    ai.summarize_submission = AsyncMock(return_value=("Summary text", "gemini"))
    builder = UniversalDigestBuilder(repomix_client=repomix, ai_gateway=ai)

    digest = await builder.build_digest(file_path=str(zip_path), git_repo_url="https://github.com/org/repo", project_title="Test")
    assert digest.content == "Summary text"
    assert repomix.pack_source_code.await_count == 2


def test_categories_ready_ignores_empty_groups_in_zero_weight_categories():
    from app.modules.gradebook.services.base_helper import GradebookBaseHelper

    cats = [
        types.SimpleNamespace(category_key="assignments", weight_percent=Decimal("100"), is_active=True),
        types.SimpleNamespace(category_key="attendance", weight_percent=Decimal("0"), is_active=True),
        types.SimpleNamespace(category_key="midterm", weight_percent=Decimal("0"), is_active=True),
        types.SimpleNamespace(category_key="final", weight_percent=Decimal("0"), is_active=True),
    ]
    g_assign = types.SimpleNamespace(id=uuid.uuid4(), category_key="assignments", weight_percent=Decimal("100"), distribution_mode="EQUAL", drop_lowest_count=0, is_active=True)
    g_att = types.SimpleNamespace(id=uuid.uuid4(), category_key="attendance", weight_percent=Decimal("100"), distribution_mode="EQUAL", drop_lowest_count=0, is_active=True)
    col = types.SimpleNamespace(group_id=g_assign.id, is_active=True, weight_within_group=None, multiplier=None)

    assert GradebookBaseHelper.categories_ready(cats, [g_assign, g_att], [col]) is True


def test_multi_source_four_categories_with_sub_items_and_hurdle():
    from app.modules.gradebook.calculation import calculate_final_grade

    result = calculate_final_grade(
        [
            GroupInput("g-att", "attendance", Decimal("100"), "EQUAL", [ColumnInput("att1", Decimal("10"), Decimal("9"))]),
            GroupInput(
                "g-asn",
                "assignments",
                Decimal("100"),
                "CUSTOM",
                [
                    ColumnInput("a1", Decimal("10"), Decimal("8"), weight_within_group=Decimal("30")),
                    ColumnInput("a2", Decimal("20"), Decimal("18"), weight_within_group=Decimal("70")),
                ],
            ),
            GroupInput(
                "g-mid",
                "midterm",
                Decimal("100"),
                "MULTIPLIER",
                [
                    ColumnInput("m1", Decimal("10"), Decimal("6"), multiplier=Decimal("1")),
                    ColumnInput("m2", Decimal("10"), Decimal("9"), multiplier=Decimal("2")),
                ],
            ),
            GroupInput(
                "g-fin",
                "final",
                Decimal("100"),
                "EQUAL",
                [ColumnInput("f1", Decimal("10"), Decimal("8"))],
                is_hurdle=True,
                hurdle_min_score=Decimal("4.0"),
            ),
        ],
        category_weights={"attendance": 10, "assignments": 30, "midterm": 20, "final": 40},
    )
    # attendance=9.0*0.1=0.9, assignments=(8*0.3+9*0.7)=8.7*0.3=2.61, midterm=(6+18)/3=8.0*0.2=1.6, final=8.0*0.4=3.2
    # total = 0.9 + 2.61 + 1.6 + 3.2 = 8.31 -> 8.3 (B+)
    assert result.category_scores_10["assignments"] == Decimal("8.7")
    assert result.category_scores_10["midterm"] == Decimal("8.0")
    assert result.total_score_10 == Decimal("8.3")
    assert result.letter_grade == "B+"
    assert result.gpa_4 == Decimal("3.5")
    assert result.hurdle_failed is False


@pytest.mark.asyncio
async def test_sync_quiz_grade_link_preserves_midterm_weight_on_create_and_publish(monkeypatch):
    import inspect
    from app.modules.examination.services import quiz_config_service, quiz_grade_link_helper

    create_src = inspect.getsource(quiz_config_service.QuizConfigServiceMixin.create_quiz)
    update_src = inspect.getsource(quiz_config_service.QuizConfigServiceMixin.update_quiz_settings)
    assert "register_column=False" not in create_src
    assert "register_column=True" in create_src
    assert "register_column=True" in update_src

    captured = {}

    class FakeGradebookService:
        def __init__(self, db):
            self.db = db

        async def register_source_column(self, **kwargs):
            captured.update(kwargs)
            return types.SimpleNamespace(id=uuid.uuid4())

    monkeypatch.setattr(quiz_grade_link_helper, "GradebookPublicService", FakeGradebookService)

    fake_group = types.SimpleNamespace(id=uuid.uuid4(), category_key="midterm")

    class FakeResult:
        def __init__(self, value):
            self._value = value

        def scalar_one_or_none(self):
            return self._value

    db = MagicMock()
    db.get = AsyncMock(return_value=fake_group)
    db.execute = AsyncMock(side_effect=[FakeResult(fake_group), FakeResult(None)])
    db.flush = AsyncMock()

    quiz = types.SimpleNamespace(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        title="Kiểm tra giữa kỳ",
        grade_group_id=None,
        grade_multiplier=Decimal("1.00"),
    )

    await quiz_grade_link_helper.sync_quiz_grade_link(
        db,
        quiz,
        grade_category="midterm",
        weight_percent=Decimal("50"),
        is_graded=True,
        register_column=True,
    )
    assert quiz.grade_group_id == fake_group.id
    assert captured["weight_within_group"] == Decimal("50")
    assert captured["item_type"] == "EXAMINATION"
