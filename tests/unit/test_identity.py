# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Identity tests for session authentication, TOTP and contextual roles."""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock
import uuid

from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest

from app.core.security import decode_access_token, hash_password
from app.main import app
from app.modules.identity.exceptions import InvalidCredentialsWithAttemptsException
from app.modules.identity.mfa_store import MfaState, default_mfa_store
from app.modules.identity.schemas import CourseRoleClaim, LoginRequest
from app.modules.identity.totp import generate_secret, generate_totp, generate_totp_from_bytes, verify_totp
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
    response = TestClient(app).post("/api/v1/auth/login", json={"identifier": "", "password": ""})
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_wrong_password_records_attempt_and_remaining_attempts():
    db = AsyncMock()
    user = _make_user(password="Correct@2026")
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    with pytest.raises(InvalidCredentialsWithAttemptsException) as error:
        await _service(db, repo).authenticate("gv01@adlas.edu.vn", "Wrong@2026", client_ip="10.0.0.1")

    assert error.value.status_code == 401
    assert error.value.detail["remaining_attempts"] == 4
    repo.record_login_attempt.assert_awaited_once_with(user.id, success=False, client_ip="10.0.0.1")


@pytest.mark.asyncio
async def test_locked_account_rejected_even_with_valid_password():
    db = AsyncMock()
    user = _make_user(password="Correct@2026", failed_login_count=99,
                      locked_until=datetime.now(timezone.utc) + timedelta(days=1))
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    with pytest.raises(HTTPException) as error:
        await _service(db, repo).authenticate("gv01@adlas.edu.vn", "Correct@2026", client_ip="10.0.0.2")

    assert error.value.status_code == 423
    repo.record_login_attempt.assert_not_awaited()

@pytest.mark.asyncio
async def test_login_without_mfa_returns_access_and_refresh_tokens():
    db = AsyncMock()
    user = _make_user(password="Correct@2026")
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()

    result = await _service(db, repo).authenticate("gv01@adlas.edu.vn", "Correct@2026")

    assert result.access_token is not None
    assert result.refresh_token is not None
    assert result.requires_mfa is False
    assert result.mfa_token is None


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

@pytest.fixture(autouse=True)
def mock_mfa_lookup(monkeypatch):
    get_state = AsyncMock(return_value=MfaState(enabled=False, secret=None))
    monkeypatch.setattr(default_mfa_store, "get_state", get_state)
    return get_state


@pytest.mark.asyncio
async def test_mfa_login_defers_session_creation(mock_mfa_lookup):
    db = AsyncMock()
    user = _make_user()
    repo = MagicMock()
    repo.get_by_identifier = AsyncMock(return_value=user)
    repo.record_login_attempt = AsyncMock()
    mock_mfa_lookup.return_value = MfaState(enabled=True, secret="JBSWY3DPEHPK3PXP")

    result = await _service(db, repo).authenticate(user.email, "Teacher@2026!")

    assert result.requires_mfa
    assert result.access_token is None
    assert result.refresh_token is None
    claims = decode_access_token(result.mfa_token)
    assert claims["type"] == "mfa_pending"
    assert claims["sub"] == str(user.id)
    repo.record_login_attempt.assert_not_awaited()
    db.add.assert_not_called()

@pytest.mark.parametrize(
    ("timestamp", "digest", "key", "expected"),
    [
        # RFC 6238 Appendix B Test Vectors (8-digit TOTP, 30s time step)
        (59, "sha1", b"12345678901234567890", "94287082"),
        (59, "sha256", b"12345678901234567890123456789012", "46119246"),
        (59, "sha512", b"1234567890123456789012345678901234567890123456789012345678901234", "90693936"),
        (1111111109, "sha1", b"12345678901234567890", "07081804"),
        (1111111109, "sha256", b"12345678901234567890123456789012", "68084774"),
        (1111111109, "sha512", b"1234567890123456789012345678901234567890123456789012345678901234", "25091201"),
        (1111111111, "sha1", b"12345678901234567890", "14050471"),
        (1111111111, "sha256", b"12345678901234567890123456789012", "67062674"),
        (1111111111, "sha512", b"1234567890123456789012345678901234567890123456789012345678901234", "99943326"),
        (1234567890, "sha1", b"12345678901234567890", "89005924"),
        (1234567890, "sha256", b"12345678901234567890123456789012", "91819424"),
        (1234567890, "sha512", b"1234567890123456789012345678901234567890123456789012345678901234", "93441116"),
        (2000000000, "sha1", b"12345678901234567890", "69279037"),
        (2000000000, "sha256", b"12345678901234567890123456789012", "90698825"),
        (2000000000, "sha512", b"1234567890123456789012345678901234567890123456789012345678901234", "38618901"),
        (20000000000, "sha1", b"12345678901234567890", "65353130"),
        (20000000000, "sha256", b"12345678901234567890123456789012", "77737706"),
        (20000000000, "sha512", b"1234567890123456789012345678901234567890123456789012345678901234", "47863826"),
    ],
)
def test_totp_matches_rfc6238_reference_vectors(
    timestamp: int,
    digest: str,
    key: bytes,
    expected: str,
):
    """Verify TOTP output matches all RFC 6238 Appendix B reference vectors."""
    actual = generate_totp_from_bytes(
        key=key,
        timestamp=timestamp,
        time_step=30,
        digits=8,
        digest=digest,
    )
    assert actual == expected


def test_totp_accepts_one_step_clock_drift_and_rejects_two():
    """Verify +/-1 step (30s) clock drift is accepted and +/-2 steps (60s) is rejected."""
    secret = generate_secret()
    base_ts = 1_700_000_010
    code = generate_totp(secret, timestamp=base_ts)

    assert verify_totp(secret, code, timestamp=base_ts, window=1) is True
    assert verify_totp(secret, code, timestamp=base_ts - 30, window=1) is True
    assert verify_totp(secret, code, timestamp=base_ts + 30, window=1) is True
    assert verify_totp(secret, code, timestamp=base_ts - 60, window=1) is False
    assert verify_totp(secret, code, timestamp=base_ts + 60, window=1) is False
