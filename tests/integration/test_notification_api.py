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

"""PostgreSQL API checks for recipient isolation and notification read state."""

import os
import uuid

from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.database import get_db
from app.main import app
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import User, UserNotification


@pytest_asyncio.fixture
async def notification_client():
    url = os.environ.get("DATABASE_URL")
    if not url:
        pytest.skip("DATABASE_URL is not configured for PostgreSQL integration tests")
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    engine = create_async_engine(url, pool_pre_ping=True)
    connection = await engine.connect()
    transaction = await connection.begin()
    session = AsyncSession(bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint")
    active_user: list[User] = []

    async def _get_db():
        yield session
        await session.flush()

    async def _get_user():
        return CurrentUser(user=active_user[0], token="notification-integration-test")

    saved_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = _get_db
    app.dependency_overrides[get_current_user] = _get_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
        try:
            yield client, session, active_user
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(saved_overrides)
            await session.close()
            await transaction.rollback()
            await connection.close()
            await engine.dispose()


@pytest.mark.asyncio
async def test_notifications_are_recipient_scoped_and_read_state_is_persisted(notification_client):
    client, session, active_user = notification_client
    suffix = uuid.uuid4().hex[:12]
    recipients = [User(
        id=uuid.uuid4(), email=f"notice-{suffix}-{index}@example.test", full_name=f"Notice User {index}",
        password_hash="test-only", system_role="USER",
    ) for index in range(2)]
    session.add_all(recipients)
    await session.flush()
    rows = [UserNotification(
        recipient_id=user.id, event_type="GRADE_RELEASED", title=f"Grade notice {index}",
        body="The grade is available.", dedupe_key=f"notice-test:{suffix}:{index}",
    ) for index, user in enumerate(recipients)]
    session.add_all(rows)
    await session.flush()

    active_user.append(recipients[0])
    feed = await client.get("/api/v1/notifications")
    assert feed.status_code == 200
    assert feed.json()["unread_count"] == 1
    assert [item["title"] for item in feed.json()["items"]] == ["Grade notice 0"]

    foreign_read = await client.patch(f"/api/v1/notifications/{rows[1].id}/read")
    assert foreign_read.status_code == 404
    own_read = await client.patch(f"/api/v1/notifications/{rows[0].id}/read")
    assert own_read.status_code == 200
    assert own_read.json()["read_at"] is not None

    feed_after = await client.get("/api/v1/notifications")
    assert feed_after.json()["unread_count"] == 0
