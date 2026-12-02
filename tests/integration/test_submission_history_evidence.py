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

"""PostgreSQL checks for reopening only the learner's immutable submission evidence."""

from datetime import date, datetime, timedelta, timezone
import os
import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.database import get_db
from app.main import app
from app.modules.assessment.models import (
    Assignment,
    AssignmentSubmission,
    SubmissionArtifact,
    StudentGroup,
    SubmissionSummary,
    VivaMemberSession,
    VivaTranscript,
)
from app.modules.course.models import Course, CourseEnrollment
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User


@pytest_asyncio.fixture
async def history_session():
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    engine = create_async_engine(url, pool_pre_ping=True)
    connection = await engine.connect()
    transaction = await connection.begin()
    session = AsyncSession(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        await session.close()
        await transaction.rollback()
        await connection.close()
        await engine.dispose()


async def _setup(history_session, *, group_submission: bool):
    suffix = uuid.uuid4().hex[:12]
    learner = User(id=uuid.uuid4(), email=f"history-{suffix}@example.test", full_name="History Learner", password_hash="test", system_role="USER")
    second = User(id=uuid.uuid4(), email=f"history-peer-{suffix}@example.test", full_name="History Peer", password_hash="test", system_role="USER") if group_submission else None
    course = Course(
        id=uuid.uuid4(), course_code=f"HIST{suffix.upper()}", section_code="01", name="History Evidence",
        semester="HK2-2026", credits=3, start_date=date.today(), end_date=date.today() + timedelta(days=90),
        status="PUBLISHED", created_by=learner.id,
    )
    assignment = Assignment(
        id=uuid.uuid4(), course_id=course.id, title="Immutable submission", instructions="Review own evidence",
        due_date=datetime.now(timezone.utc) + timedelta(days=5), is_published=True,
        is_group_assignment=group_submission, assignment_type="GROUP" if group_submission else "standard",
    )
    history_group = StudentGroup(
        id=uuid.uuid4(), assignment_id=assignment.id, group_name="History Group", join_code=suffix[:6].upper(),
        leader_student_id=learner.id, is_finalized=True,
    ) if group_submission else None
    submission = AssignmentSubmission(
        id=uuid.uuid4(), assignment_id=assignment.id, user_id=learner.id,
        group_id=history_group.id if history_group else None, version=1, project_title="Version one",
        file_url="stored/version-one.pdf", ai_disclosure_data={"self_contribution_pct": 80},
        self_contribution_pct=80, is_pledge_signed=True, status="VIVA_COMPLETED",
        group_beneficiary_snapshot=[{"student_id": str(learner.id)}, {"student_id": str(second.id)}] if second else [],
    )
    history_session.add_all([learner] + ([second] if second else []))
    await history_session.flush()
    history_session.add_all([course, assignment])
    if history_group:
        history_session.add(history_group)
    await history_session.flush()
    history_session.add_all([
        CourseEnrollment(course_id=course.id, user_id=learner.id, contextual_role="STUDENT", enrollment_status="ACTIVE"),
        *([CourseEnrollment(course_id=course.id, user_id=second.id, contextual_role="STUDENT", enrollment_status="ACTIVE")] if second else []),
        submission,
        SubmissionArtifact(
            id=uuid.uuid4(), submission_id=submission.id, artifact_type="FILE",
            storage_key="/app/uploads/submissions/private/version-one.pdf", original_name="report.pdf",
            media_type="application/pdf", byte_size=1024, scan_status="CLEAN",
        ),
        SubmissionSummary(
            id=uuid.uuid4(), submission_id=submission.id, submission_version=1,
            input_digest_sha256="a" * 64, summary_text="Saved summary for v1", status="COMPLETED", prompt_version="viva-questions-v2",
        ),
    ])
    if group_submission:
        history_session.add_all([
            VivaMemberSession(
                id=uuid.uuid4(), submission_id=submission.id, student_id=learner.id,
                submission_version=1, question_count=1, status="COMPLETED",
                questions_answers={"questions": [{"id": "q-own", "question_index": 1, "question_text": "Learner A question"}], "answers": {"q-own": {"answer_text": "Learner A private answer"}}},
            ),
            VivaMemberSession(
                id=uuid.uuid4(), submission_id=submission.id, student_id=second.id,
                submission_version=1, question_count=1, status="COMPLETED",
                questions_answers={"questions": [{"id": "q-peer", "question_index": 1, "question_text": "Learner B question"}], "answers": {"q-peer": {"answer_text": "Learner B private answer"}}},
            ),
        ])
    else:
        history_session.add(VivaTranscript(
            id=uuid.uuid4(), submission_id=submission.id,
            questions_answers={"ai_digest_summary": "Personal transcript summary", "summary_status": "COMPLETED", "questions": [{"id": "q-own", "question_index": 1, "question_text": "Personal question"}], "answers": {"q-own": {"answer_text": "Personal answer"}}},
            status="COMPLETED",
        ))
    await history_session.flush()
    return learner, second, assignment


async def _call_assignment_detail_api(session: AsyncSession, assignment_id: uuid.UUID, learner: User):
    async def override_db():
        yield session

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(user=learner, token="integration-test-token")
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
            return await client.get(f"/api/v1/assessments/assignments/{assignment_id}")
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)


@pytest.mark.asyncio
async def test_individual_history_reopens_saved_summary_viva_and_answers(history_session):
    learner, _second, assignment = await _setup(history_session, group_submission=False)
    response = await _call_assignment_detail_api(history_session, assignment.id, learner)
    assert response.status_code == 200, response.text
    submission = response.json()["submissions"][0]
    assert submission["history_evidence"]["summary_text"] == "Saved summary for v1"
    assert submission["history_evidence"]["viva_status"] == "COMPLETED"
    assert submission["history_evidence"]["questions"][0]["question_text"] == "Personal question"
    assert submission["history_evidence"]["answers"]["q-own"]["answer_text"] == "Personal answer"
    assert submission["artifacts"][0]["original_name"] == "report.pdf"
    assert submission["artifacts"][0]["storage_key"] is None


@pytest.mark.asyncio
async def test_group_history_returns_only_the_current_members_private_viva(history_session):
    _learner, member, assignment = await _setup(history_session, group_submission=True)
    response = await _call_assignment_detail_api(history_session, assignment.id, member)
    assert response.status_code == 200, response.text
    evidence = response.json()["submissions"][0]["history_evidence"]
    assert evidence["summary_text"] == "Saved summary for v1"
    assert evidence["questions"][0]["question_text"] == "Learner B question"
    assert evidence["answers"]["q-peer"]["answer_text"] == "Learner B private answer"
    assert "q-own" not in evidence["answers"]
    assert "Learner A private answer" not in str(evidence)
