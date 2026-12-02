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

"""Unit coverage for the Socratic provider budget and account-wide exam guard."""

import asyncio
import json
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, Mock
from uuid import uuid4

import httpx
import pytest
from app.modules.ai_gateway import service as gateway_module
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.examination.exceptions import ExamAiLockedException
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.examination.repository import ExaminationRepository
from app.modules.learning.service import LearningMaterialService
from app.modules.learning.socratic_service import (
    FALLBACK,
    REFUSAL,
    WRAP_UP,
    normalize_socratic_text,
    select_socratic_feedback,
)

SAMPLE_CRITERIA = [
    {
        "id": "application",
        "label": "Vận dụng",
        "description": "Nêu một tình huống phù hợp với ý chính của đoạn đọc.",
        "hint": "Em thử chọn một tình huống gần gũi có đặc điểm giống đoạn đang đọc được không?",
    },
    {
        "id": "reasoning",
        "label": "Lập luận",
        "description": "Giải thích điểm tương đồng giữa tình huống và khái niệm.",
        "hint": "Chi tiết nào trong đoạn đọc giúp em giải thích lựa chọn của mình?",
    },
]
from docx import Document
from pptx import Presentation
from pptx.util import Inches


@pytest.fixture
def socratic_gateway():
    gateway = AIGatewayService()
    gateway.provider = "gemini"
    gateway.gemini_key = "local-test-key"
    gateway.gemini_model = "test-model"
    return gateway


def install_mock_provider(monkeypatch, handler):
    original_client = httpx.AsyncClient

    def make_client(**kwargs):
        return original_client(transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(gateway_module.httpx, "AsyncClient", make_client)


def assessment_response(assessment):
    return httpx.Response(
        200,
        json={"candidates": [{"content": {"parts": [{"text": json.dumps(assessment)}]}}]},
    )


@pytest.mark.asyncio
async def test_socratic_provider_classifies_once_without_exposing_identity(monkeypatch, socratic_gateway):
    requests = []
    assessment = {
        "asks_for_solution": False,
        "observations": [{
            "criterion_id": "c1",
            "status": "demonstrated",
            "evidence": "Cần một điều kiện dừng.",
        }],
    }

    def handle(request):
        requests.append(request)
        return assessment_response(assessment)

    install_mock_provider(monkeypatch, handle)
    result = await socratic_gateway.assess_socratic({
        "question": "Điều gì giúp vòng lặp kết thúc?",
        "answer": "Cần một điều kiện dừng.",
        "student_email": "private@example.invalid",
        "criteria": [{"id": "c1", "description": "Giải thích điều kiện dừng", "hint": "local only"}],
    })

    assert result == assessment
    assert len(requests) == 1
    request = requests[0]
    assert request.method == "POST"
    assert request.url.path.endswith("/test-model:generateContent")
    assert not request.url.query
    assert request.headers["x-goog-api-key"] == "local-test-key"
    body = json.loads(request.content)
    assert body["generationConfig"]["responseMimeType"] == "application/json"
    assert body["generationConfig"]["responseJsonSchema"]["additionalProperties"] is False
    model_input = json.loads(body["contents"][0]["parts"][0]["text"])
    assert model_input == {
        "question": "Điều gì giúp vòng lặp kết thúc?",
        "answer": "Cần một điều kiện dừng.",
        "criteria": [{"id": "c1", "description": "Giải thích điều kiện dừng"}],
    }


@pytest.mark.asyncio
@pytest.mark.parametrize("status", [302, 429, 503])
async def test_socratic_provider_does_not_redirect_retry_or_fallback(monkeypatch, socratic_gateway, status):
    requests = []

    def handle(request):
        requests.append(request)
        return httpx.Response(status, headers={"Location": "https://example.invalid/redirect"})

    install_mock_provider(monkeypatch, handle)
    assert await socratic_gateway.assess_socratic({"answer": "Bài thử"}) is None
    assert len(requests) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("body", [[], {"candidates": []}, {"candidates": [None]}, {"candidates": [
    {"content": {"parts": [{"text": "prose, not JSON"}]}}
]}])
async def test_socratic_provider_rejects_malformed_responses(monkeypatch, socratic_gateway, body):
    install_mock_provider(monkeypatch, lambda request: httpx.Response(200, json=body))
    assert await socratic_gateway.assess_socratic({"answer": "Bài thử"}) is None


@pytest.mark.asyncio
async def test_socratic_provider_has_a_total_deadline(monkeypatch, socratic_gateway):
    started = asyncio.Event()

    async def handle(request):
        started.set()
        await asyncio.Event().wait()

    install_mock_provider(monkeypatch, handle)
    monkeypatch.setattr(gateway_module, "_SOCRATIC_TIMEOUT_SECONDS", 0.05)
    assert await asyncio.wait_for(socratic_gateway.assess_socratic({"answer": "Bài thử"}), 1) is None
    assert started.is_set()


@pytest.mark.asyncio
async def test_socratic_provider_returns_fallback_without_waiting_when_at_capacity(monkeypatch, socratic_gateway):
    full = asyncio.Event()
    release = asyncio.Event()
    request_count = 0

    async def handle(request):
        nonlocal request_count
        request_count += 1
        if request_count == 8:
            full.set()
        await release.wait()
        return assessment_response({"asks_for_solution": False, "observations": []})

    install_mock_provider(monkeypatch, handle)
    active = [
        asyncio.create_task(socratic_gateway.assess_socratic({"answer": "Bài thử"}))
        for _ in range(8)
    ]
    try:
        await asyncio.wait_for(full.wait(), 1)
        assert await asyncio.wait_for(socratic_gateway.assess_socratic({"answer": "Vượt giới hạn"}), 1) is None
        assert request_count == 8
    finally:
        release.set()
        await asyncio.gather(*active)


@pytest.mark.asyncio
@pytest.mark.parametrize("locked", [False, True])
async def test_socratic_public_guard_checks_the_account_and_uses_existing_error(locked):
    now = datetime(2026, 11, 28, tzinfo=UTC)
    student_id = uuid4()
    repo = Mock()
    repo.has_active_socratic_lock = AsyncMock(return_value=locked)
    service = ExaminationPublicService(AsyncMock(), repo=repo)

    if locked:
        with pytest.raises(ExamAiLockedException) as caught:
            await service.assert_socratic_allowed(student_id, now)
        assert caught.value.detail["code"] == "E-13"
        assert caught.value.status_code == 403
    else:
        await service.assert_socratic_allowed(student_id, now)
    repo.has_active_socratic_lock.assert_awaited_once_with(student_id, now)


@pytest.mark.asyncio
async def test_socratic_exam_lookup_checks_only_qualifying_nonexpired_attempts_across_courses():
    now = datetime(2026, 11, 28, tzinfo=UTC)
    student_id = uuid4()
    db = AsyncMock()
    result = Mock()
    result.scalar_one_or_none.return_value = uuid4()
    db.execute.return_value = result

    assert await ExaminationRepository(db).has_active_socratic_lock(student_id, now) is True

    statement = db.execute.await_args.args[0].compile()
    sql = str(statement)
    assert "course_id" not in sql
    assert "tutor_security_mode" in sql
    assert " IN " in sql
    assert "quiz_submissions.expires_at" in sql
    assert student_id in statement.params.values()
    assert now - timedelta(minutes=5) in statement.params.values()
    assert "IN_PROGRESS" in statement.params.values()
    assert ["CONTROLLED", "REMOTE_PROCTORED"] in statement.params.values()


def test_socratic_feedback_uses_dynamic_guidance_when_valid_and_falls_back_to_hint():
    answer = "Ví dụ của em là phân trang danh sách."
    result = {
        "asks_for_solution": False,
        "observations": [
            {"criterion_id": "application", "status": "demonstrated", "evidence": "phân trang danh sách"},
            {"criterion_id": "reasoning", "status": "partial", "evidence": None},
        ],
        "feedback": "Ví dụ phân trang rất hợp lý.",
        "follow_up_question": "Vì sao phân trang lại giúp giảm tải ở tình huống này?",
    }
    response, observations, status, follow_up = select_socratic_feedback(result, SAMPLE_CRITERIA, answer, 1)
    assert "Ví dụ phân trang rất hợp lý." in response
    assert "Vì sao phân trang lại giúp giảm tải ở tình huống này?" in response
    assert [item["status"] for item in observations] == ["demonstrated", "partial"]
    assert status == "ready" and follow_up

    # When AI omits dynamic feedback, it safely falls back to the authored hint
    static_result = {
        "asks_for_solution": False,
        "observations": [
            {"criterion_id": "application", "status": "demonstrated", "evidence": "phân trang danh sách"},
            {"criterion_id": "reasoning", "status": "partial", "evidence": None},
        ],
    }
    response_hint, _, status_hint, follow_up_hint = select_socratic_feedback(
        static_result, SAMPLE_CRITERIA, answer, 2
    )
    assert response_hint == SAMPLE_CRITERIA[1]["hint"]
    assert status_hint == "ready" and follow_up_hint


def test_socratic_feedback_closes_on_third_turn_with_dynamic_or_wrap_up():
    result = {
        "asks_for_solution": False,
        "observations": [
            {"criterion_id": "application", "status": "not_demonstrated", "evidence": None},
            {"criterion_id": "reasoning", "status": "not_demonstrated", "evidence": None},
        ],
        "feedback": "Em cần xem lại phần điều kiện dừng trong bài học trước khi tiếp tục.",
        "follow_up_question": None,
    }
    response, _, status, follow_up = select_socratic_feedback(result, SAMPLE_CRITERIA, "Em chưa hiểu.", 3)
    assert response == "Em cần xem lại phần điều kiện dừng trong bài học trước khi tiếp tục."
    assert status == "ready" and not follow_up

    fallback_turn3 = {
        "asks_for_solution": False,
        "observations": [
            {"criterion_id": "application", "status": "not_demonstrated"},
            {"criterion_id": "reasoning", "status": "not_demonstrated"},
        ],
    }
    response3, _, status3, follow_up3 = select_socratic_feedback(fallback_turn3, SAMPLE_CRITERIA, "Em chưa hiểu.", 3)
    assert response3 == WRAP_UP
    assert status3 == "ready" and not follow_up3


def test_socratic_feedback_rejects_fabricated_evidence_and_declines_solutions():
    result = {"asks_for_solution": False, "observations": [
        {"criterion_id": "application", "status": "demonstrated", "evidence": "fabricated evidence"},
        {"criterion_id": "reasoning", "status": "not_demonstrated"},
    ]}
    assert select_socratic_feedback(result, SAMPLE_CRITERIA, "Em chưa hiểu.", 1) == (
        FALLBACK, None, "unavailable", True,
    )
    assert select_socratic_feedback({"asks_for_solution": True}, SAMPLE_CRITERIA, "Giải hộ em.", 1) == (
        REFUSAL, None, "ready", True,
    )
    assert select_socratic_feedback({"asks_for_solution": True}, SAMPLE_CRITERIA, "Giải hộ em.", 3) == (
        REFUSAL, None, "ready", False,
    )
    assert normalize_socratic_text("Ca\u0300i\n\t đặt") == "Cài đặt"


@pytest.mark.parametrize("extension", ["md", "docx", "pptx", "pdf"])
def test_socratic_source_uses_the_viewer_position_in_each_supported_format(tmp_path, extension):
    file_path = tmp_path / f"reading.{extension}"
    passages = ["First section evidence.", "Independent second section evidence."]
    if extension == "md":
        file_path.write_text(f"# First\n{passages[0]}\n# Second\n{passages[1]}", encoding="utf-8")
    elif extension == "docx":
        document = Document()
        for title, passage in zip(("First", "Second"), passages, strict=True):
            document.add_heading(title, level=1)
            document.add_paragraph(passage)
        document.save(file_path)
    elif extension == "pptx":
        presentation = Presentation()
        for passage in passages:
            slide = presentation.slides.add_slide(presentation.slide_layouts[6])
            slide.shapes.add_textbox(Inches(1), Inches(1), Inches(6), Inches(1)).text = passage
        presentation.save(file_path)
    else:
        from reportlab.pdfgen import canvas as rl_canvas

        c = rl_canvas.Canvas(str(file_path))
        for passage in passages:
            c.drawString(72, 720, passage)
            c.showPage()
        c.showPage()
        c.save()

    service = LearningMaterialService(Mock())
    assert service._read_socratic_source(str(file_path), 1)[1].strip() == passages[0]
    assert service._read_socratic_source(str(file_path), 2)[1].strip() == passages[1]
    if extension == "pdf":
        assert service._read_socratic_source(str(file_path), 3)[1] == ""
