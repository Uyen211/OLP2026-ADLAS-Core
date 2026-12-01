# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Core authentication, session protection, and password recovery services."""

from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Awaitable, Callable, Deque, Dict, List, Literal, Optional
import uuid
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    revoke_token,
    token_identifier,
    verify_password,
)
from app.modules.identity.exceptions import (
    AccountDisabledException,
    InvalidCredentialsWithAttemptsException,
    PasswordMismatchException,
    ResetTokenInvalidException,
    UnauthorizedTokenException,
    UserAlreadyExistsException,
    UserCodeDuplicateException,
    WeakPasswordException,
)
from app.modules.identity.repository import IdentityRepository
from app.modules.identity.mfa_store import default_mfa_store
from app.modules.identity.totp import build_otpauth_uri, generate_secret, verify_totp
from app.modules.identity.schemas import (
    CourseRoleClaim,
    ForgotPasswordResponse,
    LoginResponse,
    MeResponse,
    MfaSetupResponse,
    RegisterRequest,
    RegisterResponse,
    TokenResponse,
)
from app.modules.system.models import SystemAuthSession, User

BURST_WINDOW_SECONDS = 60
RESET_TOKEN_EXPIRE_MINUTES = 15
REFRESH_SHORT_HOURS = 12
REFRESH_REMEMBER_DAYS = 7

# Pre-computed dummy bcrypt hash to equalize timing when user does not exist
_DUMMY_PASSWORD_HASH = hash_password("DummyTimingDefense#2026")

CourseRolesProvider = Callable[[AsyncSession, uuid.UUID], Awaitable[List[CourseRoleClaim]]]
_course_roles_provider: Optional[CourseRolesProvider] = None


def register_course_roles_provider(provider: Optional[CourseRolesProvider]) -> None:
    """Register callback (e.g. from course.public_api) to resolve contextual course roles."""
    global _course_roles_provider
    _course_roles_provider = provider


class IpRateLimiter:
    """In-process sliding window rate limiter for failed auth attempts per client IP."""

    def __init__(self, max_attempts: int = 15, window_seconds: int = BURST_WINDOW_SECONDS):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._attempts: Dict[str, Deque[float]] = defaultdict(deque)

    def _prune(self, ip: str, now_ts: float) -> Deque[float]:
        bucket = self._attempts[ip]
        cutoff = now_ts - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        return bucket

    def check_blocked(self, ip: Optional[str]) -> Optional[int]:
        """IP hard-lockout is disabled so shared campus Wi-Fi/NAT users are never blocked."""
        return None

    def record_failure(self, ip: Optional[str]) -> None:
        if not ip:
            return
        now_ts = datetime.now(timezone.utc).timestamp()
        bucket = self._prune(ip, now_ts)
        bucket.append(now_ts)

    def clear(self, ip: Optional[str]) -> None:
        if ip and ip in self._attempts:
            del self._attempts[ip]

    def reset_all(self) -> None:
        self._attempts.clear()


default_ip_rate_limiter = IpRateLimiter()


def validate_password_strength(password: str) -> bool:
    """Enforce >= 8 chars with upper, lower, digit, and special symbol."""
    if len(password) < 8:
        return False
    has_upper = any(c.isupper() for c in password)
    has_lower = any(c.islower() for c in password)
    has_digit = any(c.isdigit() for c in password)
    has_symbol = any(not c.isalnum() for c in password)
    return has_upper and has_lower and has_digit and has_symbol


def resolve_landing(
    system_role: str,
    course_roles: List[CourseRoleClaim],
) -> Literal["ADMIN_CONSOLE", "TEACHING", "LEARNING"]:
    """Determine default landing portal based on system and contextual roles (BR-01)."""
    if system_role.upper() == "ADMIN":
        return "ADMIN_CONSOLE"
    if any(item.role.upper() == "INSTRUCTOR" for item in course_roles):
        return "TEACHING"
    return "LEARNING"


class AuthService:
    """End-user authentication and account security service (T2-P-M1-01)."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[IdentityRepository] = None,
        ip_limiter: Optional[IpRateLimiter] = None,
        course_roles_provider: Optional[CourseRolesProvider] = None,
    ):
        self.db = db
        self.repo = repo or IdentityRepository(db)
        self.ip_limiter = ip_limiter or default_ip_rate_limiter
        self._course_roles_provider = course_roles_provider

    async def _resolve_course_roles(self, user_id: uuid.UUID) -> List[CourseRoleClaim]:
        provider = self._course_roles_provider or _course_roles_provider
        if provider is None:
            return []
        return await provider(self.db, user_id)

    async def _build_me_response(self, user: User) -> MeResponse:
        course_roles = await self._resolve_course_roles(user.id)
        return MeResponse(
            id=user.id,
            email=user.email,
            user_code=user.user_code,
            full_name=user.full_name,
            avatar_url=user.avatar_url,
            system_role=user.system_role,
            course_roles=course_roles,
            landing=resolve_landing(user.system_role, course_roles),
            mfa_enabled=(await default_mfa_store.get_state(self.db, user.id)).enabled,
            force_password_change=bool(getattr(user, "force_password_change", False)),
        )

    async def _issue_token_pair(
        self, user: User, remember_me: bool = False,
        client_ip: Optional[str] = None, user_agent: Optional[str] = None,
    ) -> TokenResponse:
        me = await self._build_me_response(user)
        course_roles_map = {str(item.course_id): item.role for item in me.course_roles}

        access_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        refresh_expires = (
            timedelta(days=REFRESH_REMEMBER_DAYS)
            if remember_me
            else timedelta(hours=REFRESH_SHORT_HOURS)
        )

        access_token = create_access_token(
            subject=str(user.id),
            claims={
                "type": "access",
                "system_role": user.system_role,
                "course_roles": course_roles_map,
            },
            expires_delta=access_expires,
        )
        refresh_token = create_access_token(
            subject=str(user.id),
            claims={
                "type": "refresh",
                "remember_me": remember_me,
            },
            expires_delta=refresh_expires,
        )
        access_claims = decode_access_token(access_token) or {}
        refresh_claims = decode_access_token(refresh_token) or {}
        self.db.add(SystemAuthSession(
            access_jti=token_identifier(access_token, access_claims),
            refresh_jti=token_identifier(refresh_token, refresh_claims),
            user_id=user.id,
            ip_address=client_ip,
            user_agent=user_agent,
            issued_at=datetime.fromtimestamp(int(access_claims["iat"]), tz=timezone.utc),
            access_expires_at=datetime.fromtimestamp(int(access_claims["exp"]), tz=timezone.utc),
            refresh_expires_at=datetime.fromtimestamp(int(refresh_claims["exp"]), tz=timezone.utc),
        ))
        await self.db.flush()
        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            expires_in=int(access_expires.total_seconds()),
            user=me,
        )

    async def register_user(self, payload: RegisterRequest) -> RegisterResponse:
        """Self-register a new user account with bcrypt password hashing (T2-P-M1-01)."""
        existing = await self.repo.get_by_email(payload.email)
        if existing:
            raise UserAlreadyExistsException(identifier=payload.email)

        pwd_hash = hash_password(payload.password)
        role = "TEACHER" if payload.role == "INSTRUCTOR" else "USER"
        user = await self.repo.create_user(
            email=payload.email,
            password_hash=pwd_hash,
            full_name=payload.full_name,
            system_role=role,
        )

        return RegisterResponse(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=payload.role,
            status="ACTIVE" if user.is_active else "INACTIVE",
            created_at=user.created_at,
        )

    async def authenticate(
        self,
        identifier: str,
        password: str,
        remember_me: bool = False,
        client_ip: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> LoginResponse:
        """Validate credentials and authenticate user (without hard IP lockout)."""

        user = await self.repo.get_by_identifier(identifier)
        if user is None:
            # Constant-time defense against email/code enumeration
            verify_password(password, _DUMMY_PASSWORD_HASH)
            raise InvalidCredentialsWithAttemptsException()

        if not user.is_active:
            raise AccountDisabledException()

        if user.locked_until and user.locked_until > datetime.now(timezone.utc):
            raise HTTPException(status_code=423, detail="Account locked")

        if not verify_password(password, user.password_hash):
            self.ip_limiter.record_failure(client_ip)
            user.failed_login_count = (user.failed_login_count or 0) + 1
            await self.repo.record_login_attempt(user.id, success=False, client_ip=client_ip)
            remaining = max(0, 5 - user.failed_login_count)
            raise InvalidCredentialsWithAttemptsException(remaining_attempts=remaining)



        mfa = await default_mfa_store.get_state(self.db, user.id)
        if mfa.enabled:
            if not mfa.secret:
                raise HTTPException(status_code=503, detail="MFA configuration unavailable")
            pending = create_access_token(
                subject=str(user.id),
                claims={"type": "mfa_pending", "remember_me": remember_me},
                expires_delta=timedelta(minutes=5),
            )
            return LoginResponse(requires_mfa=True, mfa_token=pending, expires_in=300)

        user.failed_login_count = 0
        await self.repo.record_login_attempt(user.id, success=True, client_ip=client_ip)
        tokens = await self._issue_token_pair(user, remember_me=remember_me, client_ip=client_ip, user_agent=user_agent)
        return LoginResponse(
            access_token=tokens.access_token,
            refresh_token=tokens.refresh_token,
            token_type=tokens.token_type,
            expires_in=tokens.expires_in,
            user=tokens.user,
        )

    async def change_initial_password(self, user: User, current_password: str,
                                      new_password: str, confirm_password: str) -> None:
        if not verify_password(current_password, user.password_hash):
            raise InvalidCredentialsWithAttemptsException()
        if new_password != confirm_password or not validate_password_strength(new_password):
            raise InvalidCredentialsWithAttemptsException()
        await self.repo.update_password_hash(user.id, hash_password(new_password))
        user.force_password_change = False
        user.updated_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def refresh_tokens(self, refresh_token: str) -> TokenResponse:
        """Rotate refresh token and issue a fresh access token with updated roles."""
        payload = decode_access_token(refresh_token)
        if payload is None or payload.get("type") != "refresh" or "sub" not in payload:
            raise UnauthorizedTokenException("Refresh token khong hop le hoac da het han.")
        refresh_jti = token_identifier(refresh_token, payload)
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"identity-refresh:{refresh_jti}", 0)
        )))
        if await self.repo.is_token_revoked(refresh_jti, token=refresh_token):
            raise UnauthorizedTokenException("Refresh token đã bị thu hồi.")

        try:
            user_id = uuid.UUID(str(payload["sub"]))
        except (ValueError, TypeError) as exc:
            raise UnauthorizedTokenException() from exc

        user = await self.repo.get_by_id(user_id)
        if user is None or not user.is_active:
            raise UnauthorizedTokenException()

        await self.repo.persist_token_revocation(refresh_token, payload, "Refresh token rotated")
        prior_session = (await self.db.execute(select(SystemAuthSession).where(
            SystemAuthSession.refresh_jti == refresh_jti
        ))).scalar_one_or_none()
        if prior_session:
            prior_session.revoked_at = datetime.now(timezone.utc)
        revoke_token(refresh_token)
        remember_me = bool(payload.get("remember_me", False))
        return await self._issue_token_pair(user, remember_me=remember_me)

    async def get_me(self, user: User) -> MeResponse:
        """Return profile and contextual roles for the authenticated user."""
        return await self._build_me_response(user)

    async def logout(self, access_token: str) -> None:
        """Persist revocation so logout remains effective across API workers/restarts."""
        payload = decode_access_token(access_token)
        if payload and payload.get("type") == "access":
            await self.repo.persist_token_revocation(access_token, payload, "User logout")
            session = (await self.db.execute(select(SystemAuthSession).where(
                SystemAuthSession.access_jti == token_identifier(access_token, payload)
            ))).scalar_one_or_none()
            if session:
                session.revoked_at = datetime.now(timezone.utc)
        revoke_token(access_token)

    async def forgot_password(self, email: str) -> ForgotPasswordResponse:
        """
        Issue a 15-minute password reset token and enqueue an outbox event.
        Always returns a neutral response to prevent account enumeration.
        """
        user = await self.repo.get_by_email(email)
        if user is not None and user.is_active:
            reset_token = create_access_token(
                subject=str(user.id),
                claims={"type": "pwd_reset", "email": user.email},
                expires_delta=timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES),
            )
            await self.repo.enqueue_outbox_event(
                event_type="identity.password_reset_requested",
                aggregate_type="USER",
                aggregate_id=user.id,
                payload={
                    "user_id": str(user.id),
                    "email": user.email,
                    "full_name": user.full_name,
                    "reset_token": reset_token,
                    "expires_in_minutes": RESET_TOKEN_EXPIRE_MINUTES,
                },
            )
        return ForgotPasswordResponse(
            message="Neu email ton tai trong he thong, lien ket dat lai mat khau co hieu luc 15 phut da duoc gui."
        )

    async def reset_password(
        self,
        token: str,
        new_password: str,
        confirm_password: str,
    ) -> None:
        """Complete password reset using a valid 15-minute reset token."""
        if new_password != confirm_password:
            raise PasswordMismatchException()

        if not validate_password_strength(new_password):
            raise WeakPasswordException()

        payload = decode_access_token(token)
        if payload is None or payload.get("type") != "pwd_reset" or "sub" not in payload:
            raise ResetTokenInvalidException()
        if await self.repo.is_token_revoked(token_identifier(token, payload), token=token):
            raise ResetTokenInvalidException()

        try:
            user_id = uuid.UUID(str(payload["sub"]))
        except (ValueError, TypeError) as exc:
            raise ResetTokenInvalidException() from exc

        user = await self.repo.get_by_id(user_id)
        if user is None or not user.is_active:
            raise ResetTokenInvalidException()

        await self.repo.update_password_hash(user.id, hash_password(new_password))
        await self.repo.persist_token_revocation(token, payload, "Password reset completed")
        revoke_token(token)

    async def update_profile(
        self,
        user: User,
        full_name: Optional[str] = None,
        user_code: Optional[str] = None,
        avatar_url: Optional[str] = None,
    ) -> MeResponse:
        """Update user profile info (T2-P-M1-01 A-2)."""
        if full_name is not None and full_name.strip():
            user.full_name = full_name.strip()
        if user_code is not None:
            user.user_code = user_code.strip() if user_code.strip() else None
        if avatar_url is not None:
            user.avatar_url = avatar_url.strip() if avatar_url.strip() else None

        self.db.add(user)
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise UserCodeDuplicateException(user.user_code) from exc
        await self.db.refresh(user)
        return await self.get_me(user)


    async def verify_mfa(
        self, token: str, code: str, client_ip: Optional[str], user_agent: Optional[str],
    ) -> TokenResponse:
        claims = decode_access_token(token)
        if not claims or claims.get("type") != "mfa_pending":
            raise HTTPException(status_code=401, detail="Invalid MFA challenge")
        user_id = uuid.UUID(claims["sub"])
        jti = token_identifier(token, claims)
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"identity-mfa:{user_id}", 0)
        )))
        user = await self.repo.get_by_id(user_id)
        if user is None or not user.is_active or await self.repo.is_token_revoked(jti, token=token):
            raise HTTPException(status_code=401, detail="Invalid MFA challenge")
        now = datetime.now(timezone.utc)
        if user.locked_until and user.locked_until > now:
            raise HTTPException(status_code=423, detail="Account locked")
        state = await default_mfa_store.get_state(self.db, user_id)
        if not state.enabled or not state.secret or not verify_totp(state.secret, code):
            user.failed_login_count = (user.failed_login_count or 0) + 1
            if user.failed_login_count >= 5:
                user.locked_until = now + timedelta(minutes=15)
            await self.repo.record_login_attempt(user_id, success=False, client_ip=client_ip)
            await self.db.commit()
            raise HTTPException(status_code=401, detail="Invalid MFA code")
        user.failed_login_count = 0
        user.locked_until = None
        await self.repo.persist_token_revocation(token, claims, reason="MFA challenge consumed")
        return await self._issue_token_pair(
            user, remember_me=bool(claims.get("remember_me")),
            client_ip=client_ip, user_agent=user_agent,
        )

    async def setup_mfa(self, user: User) -> MfaSetupResponse:
        if not await default_mfa_store.is_available(self.db):
            raise HTTPException(status_code=503, detail="MFA storage unavailable")
        if (await default_mfa_store.get_state(self.db, user.id)).enabled:
            raise HTTPException(status_code=409, detail="MFA is already enabled")
        secret = generate_secret()
        await default_mfa_store.save_secret(self.db, user.id, secret=secret, enabled=False)
        return MfaSetupResponse(
            secret=secret, otpauth_uri=build_otpauth_uri(secret=secret, account_name=user.email, issuer="ADLAS"),
        )

    async def set_mfa(self, user: User, code: str, enabled: bool) -> None:
        if not await default_mfa_store.is_available(self.db):
            raise HTTPException(status_code=503, detail="MFA storage unavailable")
        state = await default_mfa_store.get_state(self.db, user.id)
        if not state.secret or not verify_totp(state.secret, code):
            raise HTTPException(status_code=401, detail="Invalid MFA code")
        if enabled:
            await default_mfa_store.set_enabled(self.db, user.id, enabled=True)
        else:
            await default_mfa_store.clear_mfa(self.db, user.id)