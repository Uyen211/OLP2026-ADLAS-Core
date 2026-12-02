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

"""Gradebook audit log query service."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, Optional

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.gradebook.models import (
    Grade,
    GradeAuditLog,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.system.models import User


class AuditLogQueryService:
    """Queries paginated and filtered gradebook audit logs."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_audit_logs(
        self,
        course_id: uuid.UUID,
        *,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
        category_key: Optional[str] = None,
        action_type: Optional[str] = None,
        date_from: Optional[datetime] = None,
        date_to: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        StudentUser = User.__table__.alias("student_user")
        ActorUser = User.__table__.alias("actor_user")

        conditions = [GradeAuditLog.course_id == course_id]
        if action_type:
            conditions.append(GradeAuditLog.action_type == action_type)
        if category_key:
            conditions.append(GradebookGroup.category_scope == category_key)
        if date_from:
            conditions.append(GradeAuditLog.created_at >= date_from)
        if date_to:
            conditions.append(GradeAuditLog.created_at <= date_to)
        if search and search.strip():
            term = f"%{search.strip()}%"
            conditions.append(
                or_(
                    StudentUser.c.full_name.ilike(term),
                    StudentUser.c.user_code.ilike(term),
                    StudentUser.c.email.ilike(term),
                    GradebookColumn.title.ilike(term),
                )
            )

        base_stmt = (
            select(
                GradeAuditLog,
                StudentUser.c.full_name.label("student_name"),
                StudentUser.c.user_code.label("student_code"),
                ActorUser.c.full_name.label("actor_name"),
                GradebookColumn.title.label("column_title"),
                GradebookGroup.category_scope.label("category_key"),
                Grade.proposed_ai_score.label("proposed_ai_score"),
            )
            .outerjoin(StudentUser, GradeAuditLog.student_id == StudentUser.c.id)
            .outerjoin(ActorUser, GradeAuditLog.actor_id == ActorUser.c.id)
            .outerjoin(GradebookColumn, GradeAuditLog.column_id == GradebookColumn.id)
            .outerjoin(GradebookGroup, GradebookColumn.group_id == GradebookGroup.id)
            .outerjoin(Grade, GradeAuditLog.grade_id == Grade.id)
            .where(and_(*conditions))
        )

        count_stmt = (
            select(func.count(GradeAuditLog.id))
            .outerjoin(StudentUser, GradeAuditLog.student_id == StudentUser.c.id)
            .outerjoin(GradebookColumn, GradeAuditLog.column_id == GradebookColumn.id)
            .outerjoin(GradebookGroup, GradebookColumn.group_id == GradebookGroup.id)
            .where(and_(*conditions))
        )
        total = int((await self.db.execute(count_stmt)).scalar_one() or 0)

        offset = max(0, (page - 1) * page_size)
        rows = (
            await self.db.execute(
                base_stmt.order_by(GradeAuditLog.created_at.desc()).offset(offset).limit(page_size)
            )
        ).all()

        items = []
        for row in rows:
            log: GradeAuditLog = row[0]
            items.append(
                {
                    "id": str(log.id),
                    "action_type": log.action_type,
                    "student_id": str(log.student_id) if log.student_id else None,
                    "student_name": row.student_name,
                    "student_code": row.student_code,
                    "actor_name": row.actor_name or "Hệ thống",
                    "column_title": row.column_title,
                    "category_key": row.category_key,
                    "old_score": float(log.old_score) if log.old_score is not None else None,
                    "new_score": float(log.new_score) if log.new_score is not None else None,
                    "proposed_ai_score": (
                        float(row.proposed_ai_score) if row.proposed_ai_score is not None else None
                    ),
                    "reason": log.reason,
                    "created_at": log.created_at.isoformat() if log.created_at else None,
                }
            )

        total_pages = max(1, (total + page_size - 1) // page_size)
        return {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        }
