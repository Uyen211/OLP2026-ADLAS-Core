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

"""Identity tests for direct session auth, login history, and contextual RBAC.

MFA/TOTP and hard account/IP lockout are intentionally absent from the target
contract. Legacy lock columns may remain for compatibility, but must not affect
authentication decisions.
"""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock
import uuid

from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest

from app.core.security import decode_access_token, hash_password
from app.main import app
from app.modules.identity.exceptions import InvalidCredentialsWithAttemptsException
from app.modules.identity.schemas import CourseRoleClaim, LoginRequest
from app.modules.identity.service import AuthService, IpRateLimiter, resolve_landing
from app.modules.system.models import User


def _make_user(*, password="Teacher@2026!", failed_login_count=0, locked_until=None):
    return User(
        id=uuid.uuid4(),
        email="gv01@adlas.edu.vn",
        user_code="GV202601",
        full_name="Nguyen Van Giang Vien",
        password_hash=hash_password(password),
        system_role="USER",
        is_active=True,
        failed_login_count=failed_login_count,
        locked_until=locked_until,
    )


def _service(db, repo, provider=None):
    db.add = MagicMock()
    if provider is None:
        async def provider(_db, _uid):
            return []
    return AuthService(db=db, repo=repo, ip_limiter=IpRateLimiter(), course_roles_provider=provider)


def test_login_blank_fields_rejected():
    with pytest.raises(ValidationError):
        LoginRequest(identifier="   ", password="Password@1")
    with pytest.raises(ValidationError):
        LoginRequest(identifier="gv01@adlas.edu.vn", password="")
    with TestClient(app) as client:
        response = client.post("/api/v1/auth/login", json={"identifier": "", "password": ""})
        assert response.status_code == 422


@pytest.mark.asyncio
async def test_wrong_password_records_attempt_without_remaining_attempts_or_lockout():
    db = AsyncMock()
    user = _make_user(password="Correct@2026")
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    with pytest.raises(InvalidCredentialsWithAttemptsException) as error:
        await _service(db, repo).authenticate("gv01@adlas.edu.vn", "Wrong@2026", client_ip="10.0.0.1")

    assert error.value.status_code == 401
    assert "remaining_attempts" not in error.value.detail
    repo.record_login_attempt.assert_awaited_once_with(user.id, success=False, client_ip="10.0.0.1")


@pytest.mark.asyncio
async def test_legacy_locked_until_does_not_block_valid_login():
    db = AsyncMock()
    user = _make_user(password="Correct@2026", failed_login_count=99,
                      locked_until=datetime.now(timezone.utc) + timedelta(days=1))
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    result = await _service(db, repo).authenticate("gv01@adlas.edu.vn", "Correct@2026", client_ip="10.0.0.2")

    assert result.access_token
    assert result.refresh_token
    repo.record_login_attempt.assert_awaited_once_with(user.id, success=True, client_ip="10.0.0.2")


@pytest.mark.asyncio
async def test_successful_login_has_no_mfa_response_fields():
    db = AsyncMock()
    user = _make_user(password="Correct@2026")
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    result = await _service(db, repo).authenticate("gv01@adlas.edu.vn", "Correct@2026")

    assert result.access_token is not None
    assert result.refresh_token is not None
    assert not hasattr(result, "requires_mfa")
    assert not hasattr(result, "mfa_token")


@pytest.mark.asyncio
async def test_access_token_contains_course_roles_claim():
    db = AsyncMock()
    user = _make_user(password="Correct@2026")
    course_id = uuid.uuid4()

    async def provider(_db, _uid):
        return [CourseRoleClaim(course_id=course_id, role="INSTRUCTOR", course_code="CS101")]

    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    result = await _service(db, repo, provider).authenticate("gv01@adlas.edu.vn", "Correct@2026")
    claims = decode_access_token(result.access_token)

    assert claims is not None
    assert claims["type"] == "access"
    assert claims["course_roles"] == {str(course_id): "INSTRUCTOR"}


def test_landing_resolution_by_contextual_role():
    course_id = uuid.uuid4()
    assert resolve_landing("ADMIN", []) == "ADMIN_CONSOLE"
    assert resolve_landing("USER", [CourseRoleClaim(course_id=course_id, role="INSTRUCTOR")]) == "TEACHING"
    assert resolve_landing("USER", [CourseRoleClaim(course_id=course_id, role="STUDENT")]) == "LEARNING"
