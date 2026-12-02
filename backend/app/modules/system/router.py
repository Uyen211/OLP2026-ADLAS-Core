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

import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import decode_access_token
from app.modules.identity.dependencies import get_bearer_token
from app.modules.identity.exceptions import UnauthorizedTokenException
from app.modules.identity.repository import IdentityRepository
from app.core.security import token_identifier
from app.modules.system.models import User
from app.modules.system.schemas import (
    ActiveSessionResponse,
    CourseRoleAssignRequest,
    PaginatedUsersResponse,
    RevokeSessionRequest,
    UserCreateRequest,
    UserResponse,
    UserStatusUpdateRequest,
)
from app.modules.system.service import SystemAuthService

router = APIRouter(prefix="/api/v1/system/auth", tags=["Platform Admin - Identity & Sessions"])
design_router = APIRouter(prefix="/api/v1/system", tags=["Platform Admin - Identity & Sessions"])


async def get_current_admin(
    token: str = Depends(get_bearer_token),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Require a valid, active system administrator; never bootstrap by request."""
    claims = decode_access_token(token)
    if claims is None or claims.get("type") != "access" or "sub" not in claims:
        raise UnauthorizedTokenException()
    try:
        user_id = uuid.UUID(str(claims["sub"]))
    except (ValueError, TypeError) as exc:
        raise UnauthorizedTokenException() from exc
    repo = IdentityRepository(db)
    if await repo.is_token_revoked(token_identifier(token, claims), token=token):
        raise UnauthorizedTokenException()
    user = await repo.get_by_id(user_id)
    if user is None or not user.is_active or user.system_role.upper() not in {"ADMIN", "SUPER_ADMIN"}:
        raise UnauthorizedTokenException()
    return user


@router.get("/users", response_model=PaginatedUsersResponse)
async def list_users(
    q: Optional[str] = Query(None, description="Search query for name, email, or user code"),
    role: Optional[str] = Query(None, description="Filter by system role: USER or ADMIN"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """List paginated users with optional search and role filtering."""
    service = SystemAuthService(db)
    return await service.list_users(
        search_query=q,
        role=role,
        is_active=is_active,
        page=page,
        page_size=page_size
    )


@router.post("/users", response_model=UserResponse, status_code=201)
async def create_user(
    payload: UserCreateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Create a new user account with duplicate prevention and audit trail."""
    service = SystemAuthService(db)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    return await service.create_user(
        payload=payload,
        actor=admin,
        ip_address=client_ip,
        user_agent=user_agent
    )


@router.get("/users/{user_id}", response_model=UserResponse)
async def get_user_detail(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Retrieve detailed user account information."""
    service = SystemAuthService(db)
    return await service.get_user_detail(user_id)


@router.put("/users/{user_id}/status", response_model=UserResponse)
async def update_user_status(
    user_id: uuid.UUID,
    payload: UserStatusUpdateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Lock or unlock user account. Enforces E-SYS-01 and BR-03."""
    service = SystemAuthService(db)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    return await service.update_user_status(
        target_user_id=user_id,
        payload=payload,
        actor=admin,
        ip_address=client_ip,
        user_agent=user_agent
    )


@router.post("/users/{user_id}/course-roles")
async def assign_course_role(
    user_id: uuid.UUID,
    payload: CourseRoleAssignRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Assign or update a contextual role for a user in a specific course."""
    payload.user_id = user_id
    service = SystemAuthService(db)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    return await service.assign_course_role(
        payload=payload,
        actor=admin,
        ip_address=client_ip,
        user_agent=user_agent
    )


@router.post("/revoke-session")
async def revoke_session(
    payload: RevokeSessionRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Revoke user session immediately via token blacklist and audit trail."""
    service = SystemAuthService(db)
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    return await service.revoke_session(
        request_payload=payload,
        actor=admin,
        ip_address=client_ip,
        user_agent=user_agent
    )


@router.post("/users/{user_id}/revoke-sessions")
async def revoke_user_sessions(
    user_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Design-contract alias: revoke all active sessions for one user."""
    service = SystemAuthService(db)
    return await service.revoke_user_sessions(
        user_id=user_id,
        actor=admin,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )


@design_router.post("/users/{user_id}/revoke-sessions")
async def revoke_user_sessions_design(
    user_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Canonical M0-01 path; the /system/auth alias remains supported."""
    return await SystemAuthService(db).revoke_user_sessions(
        user_id=user_id,
        actor=admin,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )


@router.get("/sessions", response_model=list[ActiveSessionResponse])
async def list_active_sessions(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """List active access sessions tracked by the identity service."""
    return await SystemAuthService(db).list_active_sessions()
