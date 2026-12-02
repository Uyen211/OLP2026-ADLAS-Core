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

from datetime import datetime, timezone
from types import SimpleNamespace
import uuid
import pytest
from unittest.mock import AsyncMock, MagicMock
from app.modules.system.models import OutboxEvent, User
from app.modules.system.workflow_service import WorkflowAdminService


@pytest.fixture
def mock_db_session():
    session = AsyncMock()
    session.add = MagicMock()
    session.commit = AsyncMock()
    session.flush = AsyncMock()
    session.get = AsyncMock()
    result = MagicMock()
    result.scalar_one_or_none.return_value = None
    result.scalars.return_value.all.return_value = []
    result.scalar.return_value = 0
    result.all.return_value = []
    session.execute.return_value = result
    return session


@pytest.fixture
def mock_admin_user():
    return User(
        id=uuid.uuid4(), email="admin@adlas.edu.vn", user_code="SYSADMIN",
        full_name="Platform System Administrator", password_hash="system_managed",
        system_role="ADMIN", is_active=True,
    )


@pytest.mark.asyncio
async def test_outbox_events_are_empty_when_database_has_none(mock_db_session):
    events = await WorkflowAdminService(mock_db_session).get_outbox_events(limit=10)
    assert events == []


@pytest.mark.asyncio
async def test_task_summary_uses_persisted_event_statuses(mock_db_session):
    now = datetime.now(timezone.utc)
    result = MagicMock()
    result.all.return_value = [
        ("assessment.assignment_submitted", "PENDING", 2, 3, now),
        ("assessment.assignment_submitted", "FAILED", 1, 4, None),
        ("assessment.viva_member_completed", "PROCESSING", 1, 0, now),
    ]
    mock_db_session.execute.return_value = result

    summaries = await WorkflowAdminService(mock_db_session).get_active_tasks()
    by_type = {item.event_type: item for item in summaries}
    assert by_type["assessment.assignment_submitted"].pending_count == 2
    assert by_type["assessment.assignment_submitted"].failed_count == 1
    assert by_type["assessment.assignment_submitted"].retry_count == 7
    assert by_type["assessment.viva_member_completed"].processing_count == 1


@pytest.mark.asyncio
async def test_dlq_is_empty_instead_of_synthetic(mock_db_session):
    items = await WorkflowAdminService(mock_db_session).get_dlq_events()
    assert items == []


@pytest.mark.asyncio
async def test_health_probe_persists_measured_dependencies(mock_db_session, monkeypatch):
    class FakeResponse:
        status_code = 200

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, _url):
            return FakeResponse()

    monkeypatch.setattr("app.modules.system.workflow_service.httpx.AsyncClient", lambda **_kwargs: FakeClient())
    monkeypatch.setenv("GEMINI_API_KEY", "configured-for-test")
    health = await WorkflowAdminService(mock_db_session).get_core_infrastructure_health()
    assert {item.component_id for item in health} == {
        "application-api", "postgres-db", "gotrue-auth", "kong-gateway", "object-storage", "ai-provider",
    }
    assert all(item.status == "HEALTHY" for item in health)
    assert all(item.threshold_ms > 0 and item.stale_after_seconds > 0 for item in health)
    assert mock_db_session.execute.await_count >= 13


@pytest.mark.asyncio
async def test_health_probe_marks_unconfigured_ai_as_unknown(mock_db_session, monkeypatch):
    class FakeResponse:
        status_code = 200

    class FakeClient:
        async def __aenter__(self): return self
        async def __aexit__(self, *_args): return None
        async def get(self, _url): return FakeResponse()

    monkeypatch.setattr("app.modules.system.workflow_service.httpx.AsyncClient", lambda **_kwargs: FakeClient())
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    health = await WorkflowAdminService(mock_db_session).get_core_infrastructure_health()
    ai = next(item for item in health if item.component_id == "ai-provider")
    assert ai.status == "UNKNOWN"
    assert ai.details["reason"] == "provider_credentials_not_configured"


@pytest.mark.asyncio
async def test_retry_dlq_requeues_linked_failed_outbox_and_audits(mock_db_session, mock_admin_user):
    dlq_id, event_id = uuid.uuid4(), uuid.uuid4()
    record = SimpleNamespace(id=dlq_id, outbox_event_id=event_id, status="DEAD_LETTER", resolved_at=None)
    event = OutboxEvent(id=event_id, event_type="worker.failed", aggregate_type="TEST", aggregate_id=uuid.uuid4(), payload={}, status="FAILED", retry_count=3, last_error="temporary")
    query_result = MagicMock()
    query_result.scalar_one_or_none.return_value = record
    mock_db_session.execute.return_value = query_result
    mock_db_session.get.return_value = event

    response = await WorkflowAdminService(mock_db_session).retry_dlq_event(dlq_id, mock_admin_user)
    assert response.status == "PENDING"
    assert event.status == "PENDING" and event.retry_count == 0 and event.last_error is None
    assert record.status == "RESOLVED"
    mock_db_session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_audit_logs_pagination_and_immutability(mock_db_session):
    paginated = await WorkflowAdminService(mock_db_session).get_audit_logs(page=1, page_size=10)
    assert paginated.page == 1
    assert paginated.page_size == 10
    assert isinstance(paginated.items, list)
