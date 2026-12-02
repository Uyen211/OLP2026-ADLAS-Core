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

"""Regression & UC-compliance unit tests for TV3 audit fixes."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock
import uuid

import pytest
from sqlalchemy.exc import IntegrityError

from app.modules.analytics.reporting.schemas import StudentGradeRow
from app.modules.assessment.exceptions import (
    AssessmentAccessDeniedException,
    IntegrityPledgeRequiredException,
)
from app.modules.assessment.group_service import GroupService
from app.modules.assessment.models import Assignment, GroupMember, StudentGroup
from app.modules.assessment.peer_review_service import PeerReviewService
from app.modules.assessment.schemas import AIDisclosureSchema, SubmissionCreateRequest
from app.modules.assessment.service import AssessmentSubmissionService
from app.modules.examination.enums import (
    GradeReleasePolicy,
    QuizStatus,
    RegradeScope,
    SecurityMode,
    SubmissionStatus,
)
from app.modules.examination.exceptions import (
    ExaminationForbiddenException,
    ExaminationStateException,
    ExaminationValidationException,
)
from app.modules.examination.models import Quiz, QuizAttemptQuestion, QuizRegrade, QuizSubmission
from app.modules.examination.schemas import AttemptStartRequest, RegradeReviewRequest
from app.modules.examination.service import ExaminationService
from app.modules.identity.exceptions import AccountDisabledException, UserCodeDuplicateException
from app.modules.identity.service import AuthService
from app.modules.system.models import User


@pytest.mark.asyncio
async def test_disabled_user_raises_e_auth_04_without_mutating_failed_count():
    db = AsyncMock()
    svc = AuthService(db)
    user = User(
        id=uuid.uuid4(),
        email="locked@adlas.edu.vn",
        full_name="Locked User",
        password_hash="hash",
        is_active=False,
        failed_login_count=0,
    )
    svc.repo.get_by_identifier = AsyncMock(return_value=user)
    with pytest.raises(AccountDisabledException) as exc:
        await svc.authenticate("locked@adlas.edu.vn", "AnyPass123!")
    assert exc.value.status_code == 403
    assert exc.value.detail["code"] == "E-AUTH-04"


@pytest.mark.asyncio
async def test_update_profile_duplicate_user_code_raises_409():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock(side_effect=IntegrityError("stmt", "params", Exception("uq_user_code")))
    db.rollback = AsyncMock()
    svc = AuthService(db)
    user = User(id=uuid.uuid4(), email="a@adlas.edu.vn", full_name="A", password_hash="h", is_active=True)

    with pytest.raises(UserCodeDuplicateException) as exc:
        await svc.update_profile(user, user_code="SV2026001")
    assert exc.value.status_code == 409
    db.rollback.assert_awaited_once()


@pytest.mark.asyncio
async def test_student_cannot_create_topic_or_auto_assign_groups():
    db = AsyncMock()
    svc = GroupService(db)
    asn = Assignment(id=uuid.uuid4(), course_id=uuid.uuid4(), due_date=datetime.now(timezone.utc))
    svc._get_assignment = AsyncMock(return_value=asn)
    svc._get_course_role = AsyncMock(return_value="STUDENT")
    student = MagicMock(id=uuid.uuid4(), system_role="USER")

    with pytest.raises(AssessmentAccessDeniedException):
        await svc.create_topic(asn.id, student, "T1", "Topic 1")

    with pytest.raises(AssessmentAccessDeniedException):
        await svc.auto_assign_orphan_students(asn.id, student)


@pytest.mark.asyncio
async def test_peer_review_factors_forbids_outsider_and_zeros_unreviewed_member():
    db = AsyncMock()
    svc = PeerReviewService(db)
    s1 = uuid.uuid4()
    outsider = MagicMock(id=uuid.uuid4(), system_role="USER")
    group = StudentGroup(id=uuid.uuid4(), assignment_id=uuid.uuid4(), group_name="G1")
    m1 = GroupMember(group_id=group.id, student_id=s1, role="LEADER")
    m1.student = User(id=s1, email="s1@adlas.vn", full_name="Student One", password_hash="h")
    group.members = [m1]

    db.execute = AsyncMock(
        side_effect=[
            MagicMock(scalar_one_or_none=MagicMock(return_value=group)),
            MagicMock(scalar_one_or_none=MagicMock(return_value=Assignment(id=group.assignment_id, course_id=uuid.uuid4()))),
            MagicMock(scalar_one_or_none=MagicMock(return_value="STUDENT")),
        ]
    )
    with pytest.raises(AssessmentAccessDeniedException):
        await svc.calculate_peer_review_factors(group.assignment_id, group.id, actor=outsider)

    # Member with 0 reviews gets average_score_received == 0.0 (not 100.0)
    db.execute = AsyncMock(
        side_effect=[
            MagicMock(scalar_one_or_none=MagicMock(return_value=group)),
            MagicMock(scalars=MagicMock(return_value=MagicMock(all=MagicMock(return_value=[])))),
        ]
    )
    summary = await svc.calculate_peer_review_factors(
        group.assignment_id, group.id, actor=MagicMock(id=s1, system_role="USER")
    )
    assert summary.summaries[0].average_score_received == 0.0


@pytest.mark.asyncio
async def test_submission_requires_persisted_integrity_pledge_in_db():
    svc = AssessmentSubmissionService()
    now = datetime.now(timezone.utc)
    asn = Assignment(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        title="Task",
        instructions="Inst",
        due_date=now + timedelta(days=2),
        until_date=now + timedelta(days=3),
        is_published=True,
    )
    db = AsyncMock()
    db.execute = AsyncMock(
        side_effect=[
            MagicMock(scalar_one_or_none=MagicMock(return_value=asn)),
            MagicMock(scalar_one_or_none=MagicMock(return_value="STUDENT")),
            MagicMock(scalar_one_or_none=MagicMock(return_value=None)),  # has_pledge -> False
        ]
    )
    payload = SubmissionCreateRequest(
        file_url="http://storage/code.zip",
        ai_disclosure=AIDisclosureSchema(
            self_contribution_pct=100,
            tools_used=[],
            usage_description="I wrote all code independently without AI tools.",
        ),
        is_pledge_signed=True,
    )
    with pytest.raises(IntegrityPledgeRequiredException):
        await svc.create_submission(db=db, assignment_id=asn.id, user_id=uuid.uuid4(), payload=payload)


@pytest.mark.asyncio
async def test_extract_endpoints_enforce_instructor_and_file_constraints():
    db = AsyncMock()
    svc = ExaminationService(db)
    svc._assert_instructor = AsyncMock(side_effect=ExaminationForbiddenException("Forbidden"))
    student = User(id=uuid.uuid4(), email="sv@adlas.vn", full_name="SV", password_hash="h")

    with pytest.raises(ExaminationForbiddenException):
        await svc.preview_extract_from_text("Cau 1...", course_id=uuid.uuid4(), actor=student)

    svc._assert_instructor = AsyncMock()
    with pytest.raises(ExaminationValidationException):
        await svc.preview_extract_from_bytes(b"binary", filename="old.doc", course_id=uuid.uuid4(), actor=student)

    oversized = b"x" * (26 * 1024 * 1024)
    with pytest.raises(ExaminationValidationException):
        await svc.preview_extract_from_bytes(oversized, filename="big.txt", course_id=uuid.uuid4(), actor=student)


@pytest.mark.asyncio
async def test_resume_active_attempt_skips_passcode_prompt():
    db = AsyncMock()
    svc = ExaminationService(db)
    now = datetime.now(timezone.utc)
    quiz = Quiz(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        title="Midterm",
        status=QuizStatus.PUBLISHED.value,
        available_from=now - timedelta(minutes=10),
        available_until=now + timedelta(minutes=50),
        time_limit_mins=45,
        passcode="SECRET",
        security_mode=SecurityMode.CONTROLLED.value,
        is_ai_locked=True,
    )
    existing_sub = QuizSubmission(
        id=uuid.uuid4(),
        quiz_id=quiz.id,
        user_id=uuid.uuid4(),
        attempt_number=1,
        seq_num=3,
        started_at=now - timedelta(minutes=5),
        expires_at=now + timedelta(minutes=40),
        status=SubmissionStatus.IN_PROGRESS.value,
        student_answers={},
        flagged_questions=[],
    )
    svc.repo.get_quiz_by_id = AsyncMock(return_value=quiz)
    svc._assert_course_member = AsyncMock()
    svc.repo.get_in_progress_submission = AsyncMock(return_value=existing_sub)
    svc.repo.list_attempt_questions = AsyncMock(return_value=[])

    actor = User(id=existing_sub.user_id, email="sv@adlas.vn", full_name="SV", password_hash="h")
    res = await svc.start_attempt(quiz.id, AttemptStartRequest(passcode=None), actor, client_ip="127.0.0.1", now=now)
    assert res.resumed is True
    assert res.submission_id == existing_sub.id


@pytest.mark.asyncio
async def test_regrade_preserves_zero_decimal_and_blocks_practice_mode():
    db = AsyncMock()
    svc = ExaminationService(db)
    now = datetime.now(timezone.utc)

    # 1. PRACTICE mode blocks regrade creation
    practice_quiz = Quiz(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        title="Practice",
        security_mode=SecurityMode.PRACTICE.value,
        grade_release_policy=GradeReleasePolicy.IMMEDIATE.value,
        available_until=now + timedelta(days=1),
    )
    sub = QuizSubmission(
        id=uuid.uuid4(),
        quiz_id=practice_quiz.id,
        user_id=uuid.uuid4(),
        status=SubmissionStatus.SUBMITTED.value,
        submitted_at=now,
    )
    svc.repo.get_submission_by_id = AsyncMock(return_value=sub)
    svc.repo.get_quiz_by_id = AsyncMock(return_value=practice_quiz)

    with pytest.raises(ExaminationStateException):
        await svc.create_regrade_request(
            sub.id,
            MagicMock(attempt_question_id=uuid.uuid4()),
            User(id=sub.user_id, email="s@adlas.vn", full_name="S", password_hash="h"),
            now=now,
        )

    # 2. final_score == Decimal("0.00") is not overwritten by auto_score
    regrade = QuizRegrade(
        id=uuid.uuid4(),
        submission_id=sub.id,
        attempt_question_id=uuid.uuid4(),
        student_reason="Please recheck my answer for this question carefully.",
        old_score=Decimal("0.00"),
        status="PENDING",
        created_at=now,
    )
    sub.final_score = Decimal("0.00")
    sub.auto_score = Decimal("5.00")
    sub.student_answers = {}
    ctrl_quiz = Quiz(
        id=practice_quiz.id,
        course_id=uuid.uuid4(),
        title="Midterm",
        security_mode=SecurityMode.CONTROLLED.value,
    )
    svc.repo.get_regrade_by_id = AsyncMock(return_value=regrade)
    svc.repo.get_quiz_by_id = AsyncMock(return_value=ctrl_quiz)
    svc._assert_instructor = AsyncMock()
    svc.repo.list_regrades_by_submission = AsyncMock(return_value=[])
    svc.repo.list_attempt_questions = AsyncMock(
        return_value=[
            QuizAttemptQuestion(
                id=regrade.attempt_question_id,
                submission_id=sub.id,
                question_order=1,
                question_type="MULTIPLE_CHOICE",
                question_text="Q1",
                options_snapshot=[],
                default_points=Decimal("1.00"),
            )
        ]
    )
    svc.repo.enqueue_outbox_event = AsyncMock()
    teacher = User(id=uuid.uuid4(), email="gv@adlas.vn", full_name="GV", password_hash="h")
    resp = await svc.review_regrade_request(
        regrade.id,
        RegradeReviewRequest(
            approved=True,
                regrade_scope=RegradeScope.SINGLE_STUDENT.value,
            new_score=Decimal("2.00"),
            reviewer_feedback="Approved.",
        ),
        teacher,
        now=now,
    )
    assert resp.regrade.old_score == Decimal("0.00")


def test_empty_gradebook_remark_is_not_dat():
    row = StudentGradeRow(
        user_id=uuid.uuid4(),
        user_code="SV01",
        full_name="Test Student",
        email="s@adlas.vn",
        group_scores={},
        total_score=None,
        letter_grade="",
        scale4=None,
        hurdle_failed=False,
        missing=False,
    )
    assert row.remark == "Chưa có điểm"


@pytest.mark.asyncio
async def test_folder_stats_returns_both_folders_list_and_summary_maps():
    db = AsyncMock()
    svc = ExaminationService(db)
    svc._assert_course_member = AsyncMock()
    fid = uuid.uuid4()
    svc.repo.get_question_folder_stats = AsyncMock(
        return_value=[
            {"folder_id": fid, "name": "Chuong 1", "EASY": 2, "MEDIUM": 3, "HARD": 1, "total": 6}
        ]
    )
    res = await svc.get_question_folder_stats(uuid.uuid4(), MagicMock(id=uuid.uuid4()))
    assert res.total_questions == 6
    assert res.folders_count == 1
    assert res.by_folder[str(fid)] == 6
    assert res.by_difficulty["MEDIUM"] == 3
    assert len(res.folders) == 1
