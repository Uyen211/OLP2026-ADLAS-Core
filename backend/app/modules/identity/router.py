# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""REST API router for end-user authentication and password recovery."""

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.identity.schemas import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    LoginResponse,
    MeResponse,
    MfaCodeRequest,
    MfaSetupResponse,
    MfaVerifyRequest,
    RefreshRequest,
    RegisterRequest,
    RegisterResponse,
    ResetPasswordRequest,
    FirstPasswordChangeRequest,
    TokenResponse,
    UpdateProfileRequest,
)
from app.modules.identity.service import AuthService

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication & Identity"])


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> RegisterResponse:
    """Self-register a new user account (T2-P-M1-01)."""
    service = AuthService(db)
    return await service.register_user(payload)


def _extract_client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> LoginResponse:
    """Authenticate by email or user_code and create a session."""
    service = AuthService(db)
    return await service.authenticate(
        identifier=payload.identifier,
        password=payload.password,
        remember_me=payload.remember_me,
        client_ip=_extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    payload: RefreshRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Exchange a valid refresh token for a new access and refresh token pair."""
    service = AuthService(db)
    return await service.refresh_tokens(payload.refresh_token)


@router.get("/me", response_model=MeResponse)
async def get_me(
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MeResponse:
    """Return authenticated user profile, contextual course roles, and landing route."""
    service = AuthService(db)
    return await service.get_me(current.user)


@router.patch("/profile", response_model=MeResponse)
async def update_profile(
    payload: UpdateProfileRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MeResponse:
    """Update profile attributes including student code (MSSV) and full name (T2-P-M1-01)."""
    service = AuthService(db)
    return await service.update_profile(
        user=current.user,
        full_name=payload.full_name,
        user_code=payload.user_code,
        avatar_url=payload.avatar_url,
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Revoke the current access token immediately."""
    service = AuthService(db)
    await service.logout(current.token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/password/forgot",
    response_model=ForgotPasswordResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> ForgotPasswordResponse:
    """Request a password reset link (always returns neutral 202 response)."""
    service = AuthService(db)
    return await service.forgot_password(payload.email)


@router.post("/password/reset", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(
    payload: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Reset account password using a valid 15-minute reset token."""
    service = AuthService(db)
    await service.reset_password(
        token=payload.token,
        new_password=payload.new_password,
        confirm_password=payload.confirm_password,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/password/first-change", status_code=status.HTTP_204_NO_CONTENT)
async def first_password_change(
    payload: FirstPasswordChangeRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Complete activation of a provisioned account without exposing temporary credentials."""
    await AuthService(db).change_initial_password(
        current.user, payload.current_password, payload.new_password, payload.confirm_password
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/mfa/verify", response_model=TokenResponse)
async def verify_mfa(payload: MfaVerifyRequest, request: Request, db: AsyncSession = Depends(get_db)):
    return await AuthService(db).verify_mfa(
        payload.mfa_token, payload.code, _extract_client_ip(request), request.headers.get("user-agent"),
    )


@router.post("/mfa/setup", response_model=MfaSetupResponse)
async def setup_mfa(current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await AuthService(db).setup_mfa(current.user)


@router.post("/mfa/enable", status_code=204)
async def enable_mfa(payload: MfaCodeRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await AuthService(db).set_mfa(current.user, payload.code, enabled=True)
    return Response(status_code=204)


@router.post("/mfa/disable", status_code=204)
async def disable_mfa(payload: MfaCodeRequest, current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await AuthService(db).set_mfa(current.user, payload.code, enabled=False)
    return Response(status_code=204)