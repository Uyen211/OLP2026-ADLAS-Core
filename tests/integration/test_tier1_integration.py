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

"""Docker/PostgreSQL acceptance for Admin probes, queue counts, role guard and logout."""

import os
import uuid
from datetime import datetime, timezone
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from app.core.database import get_db
from app.core.security import create_access_token
from app.main import app
from app.modules.system.models import OutboxEvent, User
from app.modules.system.router import get_current_admin


@pytest_asyncio.fixture
async def admin_runtime_client():
    admin_id = uuid.uuid4()
    engine = create_async_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)
    async with engine.begin() as connection:
        await connection.execute(text("""
            INSERT INTO identity.users (id, email, full_name, password_hash, system_role, is_active)
            VALUES (:id, :email, 'P7 Runtime Admin', 'test-hash', 'ADMIN', true)
        """), {"id": admin_id, "email": f"p7-admin-{admin_id.hex}@example.test"})

    admin = User(id=admin_id, email=f"p7-admin-{admin_id.hex}@example.test", full_name="P7 Runtime Admin", system_role="ADMIN", is_active=True)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        session = AsyncSession(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")

        async def override_db():
            yield session
            await session.flush()

        async def override_admin():
            return admin

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_admin] = override_admin
        transport = ASGITransport(app=app)
        try:
            async with AsyncClient(transport=transport, base_url="http://testserver") as client:
                yield client, session, admin, engine
        finally:
            app.dependency_overrides.pop(get_db, None)
            app.dependency_overrides.pop(get_current_admin, None)
            await session.close()
            await transaction.rollback()
    async with engine.begin() as connection:
        await connection.execute(text("DELETE FROM identity.users WHERE id=:id"), {"id": admin_id})
    await engine.dispose()


@pytest.mark.asyncio
async def test_admin_runtime_probes_queue_counts_role_guard_and_logout(admin_runtime_client):
    client, session, admin, _engine = admin_runtime_client

    # Keep a pending event visible only inside this transaction so the worker cannot race the assertion.
    pending = OutboxEvent(
        id=uuid.uuid4(), event_type="P7.acceptance.pending", aggregate_type="P7Test",
        aggregate_id=uuid.uuid4(), payload={"private": "must not be exposed"},
        status="PENDING", retry_count=2,
    )
    session.add(pending)
    await session.flush()

    health_response = await client.get("/api/v1/system/infrastructure/health")
    assert health_response.status_code == 200, health_response.text
    health_rows = health_response.json()
    assert {item["component_id"] for item in health_rows} == {
        "application-api", "postgres-db", "gotrue-auth", "kong-gateway", "object-storage", "ai-provider",
    }
    assert all(item["latency_ms"] >= 0 and item["threshold_ms"] > 0 for item in health_rows)
    assert all(item["last_heartbeat"] and item["stale_after_seconds"] > 0 for item in health_rows)
    assert all(item["status"] in {"HEALTHY", "DEGRADED", "UNHEALTHY", "UNKNOWN"} for item in health_rows)

    stored_probe_count = await session.scalar(text("SELECT count(*) FROM system.service_health_probes"))
    assert stored_probe_count == 6

    tasks_response = await client.get("/api/v1/system/tasks/active")
    assert tasks_response.status_code == 200, tasks_response.text
    task = next(item for item in tasks_response.json() if item["event_type"] == pending.event_type)
    assert task["pending_count"] == 1 and task["processing_count"] == 0
    assert task["failed_count"] == 0 and task["retry_count"] == 2

    outbox_response = await client.get("/api/v1/system/events/outbox?limit=10")
    item = next(row for row in outbox_response.json() if row["id"] == str(pending.id))
    assert item["status"] == "PENDING"
    assert item["payload"] == {}

    # Admin endpoint denies a valid but non-admin user when the dependency override is removed.
    user_id = uuid.uuid4()
    user = User(id=user_id, email=f"p7-user-{user_id.hex}@example.test", full_name="P7 User", password_hash="test", system_role="USER", is_active=True)
    session.add(user)
    await session.flush()
    app.dependency_overrides.pop(get_current_admin, None)
    user_token = create_access_token(subject=str(user_id), claims={"type": "access", "system_role": "USER"})
    forbidden = await client.get("/api/v1/system/tasks/active", headers={"Authorization": f"Bearer {user_token}"})
    assert forbidden.status_code == 401
    app.dependency_overrides[get_current_admin] = lambda: admin

    # Logout revocation is persisted and the same access token cannot be reused.
    admin_token = create_access_token(subject=str(admin.id), claims={"type": "access", "system_role": "ADMIN"})
    headers = {"Authorization": f"Bearer {admin_token}"}
    logout = await client.post("/api/v1/auth/logout", headers=headers)
    assert logout.status_code == 204
    reuse = await client.get("/api/v1/auth/me", headers=headers)
    assert reuse.status_code == 401
