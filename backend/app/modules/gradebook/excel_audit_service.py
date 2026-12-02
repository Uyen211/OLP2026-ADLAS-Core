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

"""Facade delegating Excel template, import, and audit log queries."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.gradebook.models import GradebookColumn
from app.modules.gradebook.services.audit_log_query_service import AuditLogQueryService
from app.modules.gradebook.services.excel_import_service import ExcelImportService
from app.modules.gradebook.services.excel_template_service import (
    CATEGORY_LABELS,
    LABEL_TO_CATEGORY,
    ExcelTemplateService,
)
from app.modules.system.models import User

__all__ = ["CATEGORY_LABELS", "LABEL_TO_CATEGORY", "GradebookExcelAuditService"]


class GradebookExcelAuditService:
    """Backward-compatible facade for Excel template, import, and audit logs."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self._templates = ExcelTemplateService(db)
        self._importer = ExcelImportService(db)
        self._audit = AuditLogQueryService(db)

    async def ensure_manual_column(
        self, course_id: uuid.UUID, category_key: str
    ) -> GradebookColumn:
        return await self._templates.ensure_manual_column(course_id, category_key)

    async def build_import_template(self, course_id: uuid.UUID) -> bytes:
        return await self._templates.build_import_template(course_id)

    async def preview_import(
        self, course_id: uuid.UUID, file_bytes: bytes, filename: str
    ) -> Dict[str, Any]:
        return await self._importer.preview_import(course_id, file_bytes, filename)

    async def confirm_import(
        self,
        course_id: uuid.UUID,
        items: List[Dict[str, Any]],
        source_type: str,
        actor: User,
    ) -> Dict[str, Any]:
        return await self._importer.confirm_import(course_id, items, source_type, actor)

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
        return await self._audit.list_audit_logs(
            course_id,
            page=page,
            page_size=page_size,
            search=search,
            category_key=category_key,
            action_type=action_type,
            date_from=date_from,
            date_to=date_to,
        )
