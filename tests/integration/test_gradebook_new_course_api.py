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

"""PostgreSQL-backed integration tests for new-course gradebook flow via real APIs only."""

import os
import uuid

from dotenv import load_dotenv
from httpx import ASGITransport, AsyncClient
import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.database import get_db
from app.core.security import hash_password
from app.main import app
from app.modules.course.service import default_join_rate_limiter
from app.modules.identity.service import default_ip_rate_limiter
from app.modules.system.models import User


def _resolve_test_db_url() -> str:
    env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
    load_dotenv(env_path)
    raw_url = os.getenv(
        "DATABASE_URL",
        "postgresql+asyncpg://adlas_admin:adlas_secure_password@localhost:5432/adlas_db",
    )
    if raw_url.startswith("postgresql://"):
        raw_url = raw_url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if not os.path.exists("/.dockerenv"):
        raw_url = raw_url.replace("@postgres:", "@localhost:")
    return raw_url


@pytest_asyncio.fixture
async def new_course_gradebook_client():
    db_url = _resolve_test_db_url()
    engine = create_async_engine(db_url, pool_pre_ping=True)
    try:
        conn = await engine.connect()
    except Exception as exc:
        await engine.dispose()
        pytest.skip(f"PostgreSQL is not reachable for integration tests: {exc}")

    outer_tx = await conn.begin()
    session = AsyncSession(
        bind=conn,
        expire_on_commit=False,
        join_transaction_mode="create_savepoint",
    )

    async def _override_get_db():
        yield session
        await session.flush()

    app.dependency_overrides[get_db] = _override_get_db
    default_ip_rate_limiter.reset_all()
    default_join_rate_limiter.reset_all()

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
            yield client, session
    finally:
        app.dependency_overrides.clear()
        default_ip_rate_limiter.reset_all()
        default_join_rate_limiter.reset_all()
        await session.close()
        await outer_tx.rollback()
        await conn.close()
        await engine.dispose()


async def _create_user_and_login(
    client: AsyncClient,
    session: AsyncSession,
    *,
    email: str,
    user_code: str,
    full_name: str,
    system_role: str,
) -> tuple[uuid.UUID, dict[str, str]]:
    user = User(
        id=uuid.uuid4(),
        email=email,
        user_code=user_code,
        full_name=full_name,
        password_hash=hash_password("Teacher@2026!"),
        system_role=system_role,
        is_active=True,
    )
    session.add(user)
    await session.flush()
    res = await client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "Teacher@2026!", "remember_me": False},
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return user.id, {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_new_course_gradebook_creates_unmuted_columns_and_exposes_student_scores(
    new_course_gradebook_client,
):
    """Ensure newly created courses work end-to-end without raw SQL group fixture inserts."""
    client, session = new_course_gradebook_client
    suffix = uuid.uuid4().hex[:6].upper()
    _, gv_headers = await _create_user_and_login(
        client,
        session,
        email=f"gv_gb_{suffix}@adlas.edu.vn",
        user_code=f"GVGB{suffix}",
        full_name="Giang Vien So Diem",
        system_role="ADMIN",
    )
    student_id, sv_headers = await _create_user_and_login(
        client,
        session,
        email=f"sv_gb_{suffix}@adlas.edu.vn",
        user_code=f"SVGB{suffix}",
        full_name="Sinh Vien So Diem",
        system_role="USER",
    )

    course_res = await client.post(
        "/api/v1/courses",
        headers=gv_headers,
        json={
            "course_code": f"GBN{suffix[:4]}",
            "section_code": "N01",
            "name": "Lap trinh Python",
            "semester": "HK1-2026",
            "credits": 3,
            "start_date": "2026-09-01",
            "end_date": "2026-12-20",
            "syllabus_text": "<p>De cuong</p>",
            "is_template": False,
        },
    )
    assert course_res.status_code == 201, course_res.text
    course_id = course_res.json()["id"]
    join_code = course_res.json()["join_code"]

    pub_res = await client.post(
        f"/api/v1/courses/{course_id}/status",
        headers=gv_headers,
        json={"target_status": "PUBLISHED"},
    )
    assert pub_res.status_code == 200, pub_res.text

    join_res = await client.post(
        "/api/v1/courses/join",
        headers=sv_headers,
        json={"join_code": join_code},
    )
    assert join_res.status_code == 200, join_res.text

    matrix_res = await client.get(f"/api/v1/gradebook/courses/{course_id}", headers=gv_headers)
    assert matrix_res.status_code == 200, matrix_res.text
    matrix = matrix_res.json()
    assert len(matrix["groups"]) >= 1
    assign_group = next(g for g in matrix["groups"] if g["category_scope"] == "assignments")

    col_res = await client.post(
        f"/api/v1/gradebook/courses/{course_id}/groups/{assign_group['id']}/columns",
        headers=gv_headers,
        json={"item_type": "MANUAL", "title": "Bai tap 1", "max_points": 10},
    )
    assert col_res.status_code == 200, col_res.text
    column = col_res.json()
    assert column["is_muted"] is False

    patch_res = await client.patch(
        f"/api/v1/gradebook/courses/{course_id}/cells",
        headers=gv_headers,
        json={
            "column_id": column["id"],
            "user_id": str(student_id),
            "official_score": 8.5,
            "expected_version": 0,
            "reason": "Cham truc tiep",
        },
    )
    assert patch_res.status_code == 200, patch_res.text
    patch_body = patch_res.json()
    assert float(patch_body["official_score"]) == 8.5

    my_grades_res = await client.get(
        f"/api/v1/gradebook/courses/{course_id}/students/me",
        headers=sv_headers,
    )
    assert my_grades_res.status_code == 200, my_grades_res.text
    my_grades = my_grades_res.json()
    assert any(c["title"] == "Bai tap 1" and float(c["official_score"]) == 8.5 for c in my_grades["columns"])
