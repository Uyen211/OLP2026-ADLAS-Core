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

import secrets
import string
import uuid
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timezone
from sqlalchemy import select
from app.core.security import decode_access_token, hash_password, revoke_token, token_identifier
from app.modules.system.models import RevokedToken, SystemAuthSession, User
from app.modules.system.repository import SystemRepository
from app.modules.system.schemas import (
    CourseRoleAssignRequest,
    PaginatedUsersResponse,
    RevokeSessionRequest,
    UserCreateRequest,
    UserResponse,
    UserStatusUpdateRequest,
)


def generate_secure_password(length: int = 10) -> str:
    """Generate a cryptographically secure random password meeting BR-02 requirements."""
    chars_lower = string.ascii_lowercase
    chars_upper = string.ascii_uppercase
    chars_digits = string.digits
    chars_symbols = "!@#$%^&*"

    # Ensure at least one character from each required character set
    password = [
        secrets.choice(chars_lower),
        secrets.choice(chars_upper),
        secrets.choice(chars_digits),
        secrets.choice(chars_symbols)
    ]
    all_chars = chars_lower + chars_upper + chars_digits + chars_symbols
    password += [secrets.choice(all_chars) for _ in range(length - 4)]
    secrets.SystemRandom().shuffle(password)
    return "".join(password)


class SystemAuthService:
    """Business logic service for technical admin user and session management."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = SystemRepository(db)

    async def list_users(
        self,
        search_query: Optional[str] = None,
        role: Optional[str] = None,
        is_active: Optional[bool] = None,
        page: int = 1,
        page_size: int = 20
    ) -> PaginatedUsersResponse:
        """Fetch paginated user list."""
        users, total, total_pages = await self.repo.get_users(
            search_query=search_query,
            role=role,
            is_active=is_active,
            page=page,
            page_size=page_size
        )
        return PaginatedUsersResponse(
            items=[UserResponse.model_validate(u) for u in users],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages
        )

    async def get_user_detail(self, user_id: uuid.UUID) -> UserResponse:
        """Get detail of a single user."""
        user = await self.repo.get_user_by_id(user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "E-404", "message": "Không tìm thấy người dùng trong hệ thống."}
            )
        return UserResponse.model_validate(user)

    async def create_user(
        self,
        payload: UserCreateRequest,
        actor: Optional[User] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> UserResponse:
        """Create a new user account with duplicate prevention and audit logging."""
        # Check duplicate email (E-4)
        existing_email = await self.repo.get_user_by_email(payload.email)
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "E-4",
                    "field": "email",
                    "message": f"Địa chỉ email '{payload.email}' đã tồn tại trong hệ thống."
                }
            )

        # Check duplicate user_code (E-4)
        if payload.user_code:
            existing_code = await self.repo.get_user_by_code(payload.user_code)
            if existing_code:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "E-4",
                        "field": "user_code",
                        "message": f"Mã định danh '{payload.user_code}' đã được đăng ký trong hệ thống."
                    }
                )

        # Determine password: auto-generate if omitted
        raw_password = payload.password if payload.password else generate_secure_password(10)
        hashed = hash_password(raw_password)

        new_user = User(
            email=payload.email.lower().strip(),
            user_code=payload.user_code.upper().strip() if payload.user_code else None,
            full_name=payload.full_name.strip(),
            password_hash=hashed,
            system_role=payload.system_role.upper().strip(),
            is_active=True,
            force_password_change=payload.force_password_change,
        )

        user = await self.repo.create_user(new_user)

        # Audit log entry
        await self.repo.log_audit(
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else "system",
            action="USER_CREATED",
            module="identity",
            details={
                "target_user_id": str(user.id),
                "target_email": user.email,
                "system_role": user.system_role,
                "auto_generated_password": payload.password is None
            },
            ip_address=ip_address,
            user_agent=user_agent,
            severity="INFO"
        )

        return UserResponse.model_validate(user)

    async def update_user_status(
        self,
        target_user_id: uuid.UUID,
        payload: UserStatusUpdateRequest,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> UserResponse:
        """Lock or unlock a user account, enforcing BR-03 and preventing self-deactivation."""
        target_user = await self.repo.get_user_by_id(target_user_id)
        if not target_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "E-404", "message": "Không tìm thấy tài khoản người dùng."}
            )

        # E-SYS-01 / E-ADMIN-01: Admin cannot deactivate own account
        if target_user.id == actor.id and not payload.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "E-SYS-01",
                    "message": "Quản trị viên không thể tự khóa tài khoản của chính mình."
                }
            )

        # BR-03: Cannot deactivate the last remaining active system administrator
        if target_user.system_role == "ADMIN" and not payload.is_active:
            active_admin_count = await self.repo.count_active_admins()
            if active_admin_count <= 1:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "BR-03",
                        "message": "Không thể khóa tài khoản quản trị viên cuối cùng đang hoạt động."
                    }
                )

        target_user.is_active = payload.is_active
        updated = await self.repo.update_user(target_user)

        # Log audit entry
        severity = "WARNING" if not payload.is_active else "INFO"
        action = "USER_DEACTIVATED" if not payload.is_active else "USER_ACTIVATED"

        await self.repo.log_audit(
            actor_id=actor.id,
            actor_email=actor.email,
            action=action,
            module="identity",
            details={
                "target_user_id": str(target_user.id),
                "target_email": target_user.email,
                "is_active": payload.is_active,
                "reason": payload.reason
            },
            ip_address=ip_address,
            user_agent=user_agent,
            severity=severity
        )

        return UserResponse.model_validate(updated)

    async def assign_course_role(
        self,
        payload: CourseRoleAssignRequest,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> dict:
        """Assign or update a contextual role for a user in a specific course."""
        from app.modules.course.enums import EnrollmentStatus
        from app.modules.course.models import CourseEnrollment
        from app.modules.course.repository import CourseRepository

        target_user = await self.repo.get_user_by_id(payload.user_id)
        if not target_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "E-USER-NOT-FOUND", "message": "Không tìm thấy người dùng mục tiêu."}
            )

        course_repo = CourseRepository(self.db)
        course = await course_repo.get_course_by_id(payload.course_id)
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "E-COURSE-NOT-FOUND", "message": "Không tìm thấy môn học mục tiêu."}
            )

        existing = await course_repo.get_enrollment(payload.course_id, payload.user_id)
        if existing:
            existing.contextual_role = payload.contextual_role
            existing.enrollment_status = EnrollmentStatus.ACTIVE.value
            await self.db.flush()
        else:
            await course_repo.create_enrollment(
                CourseEnrollment(
                    course_id=payload.course_id,
                    user_id=payload.user_id,
                    contextual_role=payload.contextual_role,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                )
            )

        await self.repo.log_audit(
            actor_id=actor.id,
            actor_email=actor.email,
            action="COURSE_ROLE_ASSIGNED",
            module="course",
            details={
                "target_user_id": str(payload.user_id),
                "course_id": str(payload.course_id),
                "contextual_role": payload.contextual_role
            },
            ip_address=ip_address,
            user_agent=user_agent,
            severity="INFO"
        )

        return {
            "status": "success",
            "message": f"Đã phân quyền {payload.contextual_role} cho {target_user.email} thành công."
        }

    async def revoke_session(
        self,
        request_payload: RevokeSessionRequest,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> dict:
        """Persist revocation so all API workers reject the session immediately."""
        token = request_payload.session_id
        tracked = (await self.db.execute(select(SystemAuthSession).where(
            SystemAuthSession.access_jti == token,
            SystemAuthSession.revoked_at.is_(None),
            SystemAuthSession.access_expires_at > datetime.now(timezone.utc),
        ))).scalar_one_or_none()
        if tracked:
            for jti, expires_at in (
                (tracked.access_jti, tracked.access_expires_at),
                (tracked.refresh_jti, tracked.refresh_expires_at),
            ):
                existing = await self.db.execute(select(RevokedToken.jti).where(RevokedToken.jti == jti))
                if existing.scalar_one_or_none() is None:
                    self.db.add(RevokedToken(jti=jti, user_id=tracked.user_id, expires_at=expires_at, reason=request_payload.reason))
            tracked.revoked_at = datetime.now(timezone.utc)
            await self.db.flush()
            await self.repo.log_audit(
                actor_id=actor.id, actor_email=actor.email, action="SESSION_REVOKED", module="identity",
                details={"revoked_session_id": tracked.access_jti, "reason": request_payload.reason},
                ip_address=ip_address, user_agent=user_agent, severity="WARNING",
            )
            return {"status": "success", "message": "Session has been revoked immediately."}

        claims = decode_access_token(token)
        if claims is None or claims.get("type") not in {"access", "refresh"} or "sub" not in claims or "exp" not in claims:
            raise HTTPException(status_code=422, detail={"code": "INVALID_SESSION", "message": "Session token không hợp lệ hoặc đã hết hạn."})
        try:
            user_id = uuid.UUID(str(claims["sub"]))
            expires_at = datetime.fromtimestamp(int(claims["exp"]), tz=timezone.utc)
        except (ValueError, TypeError, OSError) as exc:
            raise HTTPException(status_code=422, detail={"code": "INVALID_SESSION", "message": "Session token không hợp lệ."}) from exc
        jti = token_identifier(token, claims)
        exists = await self.db.execute(select(RevokedToken.jti).where(RevokedToken.jti == jti))
        if exists.scalar_one_or_none() is None:
            self.db.add(RevokedToken(
                jti=jti,
                user_id=user_id,
                expires_at=expires_at,
                reason=request_payload.reason,
            ))
            await self.db.flush()
        revoke_token(token)

        await self.repo.log_audit(
            actor_id=actor.id,
            actor_email=actor.email,
            action="SESSION_REVOKED",
            module="identity",
            details={
                "revoked_session_id": jti,
                "reason": request_payload.reason
            },
            ip_address=ip_address,
            user_agent=user_agent,
            severity="WARNING"
        )

        return {
            "status": "success",
            "message": "Session has been revoked immediately."
        }

    async def revoke_user_sessions(
        self, user_id: uuid.UUID, actor: User, ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> dict:
        """Revoke every active access/refresh session for a user (M0-01)."""
        now = datetime.now(timezone.utc)
        sessions = (await self.db.execute(select(SystemAuthSession).where(
            SystemAuthSession.user_id == user_id,
            SystemAuthSession.revoked_at.is_(None),
            SystemAuthSession.access_expires_at > now,
        ).with_for_update())).scalars().all()
        for tracked in sessions:
            for jti, expires_at in ((tracked.access_jti, tracked.access_expires_at),
                                    (tracked.refresh_jti, tracked.refresh_expires_at)):
                exists = await self.db.execute(select(RevokedToken.jti).where(RevokedToken.jti == jti))
                if exists.scalar_one_or_none() is None:
                    self.db.add(RevokedToken(jti=jti, user_id=user_id, expires_at=expires_at,
                                             reason="ADMIN_REVOKE_ALL_SESSIONS"))
            tracked.revoked_at = now
        await self.repo.log_audit(
            actor_id=actor.id, actor_email=actor.email, action="USER_SESSIONS_REVOKED",
            module="identity", details={"target_user_id": str(user_id), "count": len(sessions)},
            ip_address=ip_address, user_agent=user_agent, severity="WARNING",
        )
        await self.db.commit()
        return {"status": "success", "user_id": str(user_id), "revoked_count": len(sessions)}

    async def list_active_sessions(self):
        """Return unexpired sessions issued after session tracking was enabled."""
        from app.modules.system.schemas import ActiveSessionResponse
        now = datetime.now(timezone.utc)
        result = await self.db.execute(
            select(SystemAuthSession, User)
            .join(User, User.id == SystemAuthSession.user_id)
            .where(SystemAuthSession.revoked_at.is_(None), SystemAuthSession.access_expires_at > now)
            .order_by(SystemAuthSession.issued_at.desc())
            .limit(500)
        )
        return [ActiveSessionResponse(
            session_id=session.access_jti, user_id=user.id, email=user.email,
            user_code=user.user_code, full_name=user.full_name, system_role=user.system_role,
            ip_address=session.ip_address, user_agent=session.user_agent,
            issued_at=session.issued_at, expires_at=session.access_expires_at, status="ACTIVE",
        ) for session, user in result.all()]
