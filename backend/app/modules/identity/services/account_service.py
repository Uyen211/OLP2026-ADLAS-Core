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

"""Account password recovery and profile update mixin for IdentityService."""

from datetime import timedelta
from typing import Optional
import uuid

from sqlalchemy.exc import IntegrityError

from app.modules.identity.exceptions import (
    PasswordMismatchException,
    ResetTokenInvalidException,
    UserCodeDuplicateException,
    WeakPasswordException,
)
from app.modules.identity.schemas import ForgotPasswordResponse, MeResponse
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    revoke_token,
    token_identifier,
)
from app.modules.system.models import User

RESET_TOKEN_EXPIRE_MINUTES = 15


def validate_password_strength(password: str) -> bool:
    """Enforce >= 8 chars with upper, lower, digit, and special symbol."""
    if len(password) < 8:
        return False
    has_upper = any(c.isupper() for c in password)
    has_lower = any(c.islower() for c in password)
    has_digit = any(c.isdigit() for c in password)
    has_symbol = any(not c.isalnum() for c in password)
    return has_upper and has_lower and has_digit and has_symbol


class AccountRecoveryMixin:
    """Handles password recovery and profile updates on IdentityService."""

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
