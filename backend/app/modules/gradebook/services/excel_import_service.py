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

"""Tabular Excel/CSV grade import preview and commit service."""

from __future__ import annotations

import csv
import io
import uuid
from decimal import Decimal
from typing import Any, Dict, List

from fastapi import HTTPException
from openpyxl import load_workbook
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.models import CourseEnrollment
from app.modules.gradebook.models import GradebookColumn, GradebookGroup
from app.modules.gradebook.public_api import GradebookPublicService
from app.modules.gradebook.services.excel_template_service import (
    CATEGORY_LABELS,
    LABEL_TO_CATEGORY,
    ExcelTemplateService,
)
from app.modules.system.models import User


class ExcelImportService:
    """Handles Excel/CSV parsing, score validation, and batch grade commits."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.templates = ExcelTemplateService(db)

    @staticmethod
    def _parse_tabular_file(
        file_bytes: bytes, filename: str
    ) -> tuple[List[str], List[Dict[str, str]]]:
        lower = filename.lower()
        if lower.endswith(".csv"):
            text = file_bytes.decode("utf-8-sig", errors="replace")
            reader = csv.DictReader(io.StringIO(text))
            headers = list(reader.fieldnames or [])
            rows = [{str(k): ("" if v is None else str(v)) for k, v in r.items()} for r in reader]
            return headers, rows

        wb = load_workbook(io.BytesIO(file_bytes), data_only=True)
        ws = wb.active
        all_rows = list(ws.iter_rows(values_only=True))
        if not all_rows:
            return [], []
        headers = ["" if c is None else str(c).strip() for c in all_rows[0]]
        rows: List[Dict[str, str]] = []
        for raw in all_rows[1:]:
            if all(v is None or str(v).strip() == "" for v in raw):
                continue
            row_dict = {}
            for idx, h in enumerate(headers):
                if not h:
                    continue
                val = raw[idx] if idx < len(raw) else None
                row_dict[h] = "" if val is None else str(val).strip()
            rows.append(row_dict)
        return headers, rows

    async def preview_import(
        self, course_id: uuid.UUID, file_bytes: bytes, filename: str
    ) -> Dict[str, Any]:
        headers, rows = self._parse_tabular_file(file_bytes, filename)
        if not headers:
            raise HTTPException(status_code=400, detail="Tệp tải lên không có dữ liệu.")

        code_header = next(
            (h for h in headers if h.strip().lower() in {"mã sinh viên", "ma sinh vien", "mssv", "user_code"}),
            None,
        )
        if code_header is None:
            raise HTTPException(status_code=400, detail="Thiếu cột 'Mã sinh viên' (hoặc MSSV) trong tệp.")

        enroll_res = await self.db.execute(
            select(User.id, User.user_code, User.full_name, User.email)
            .join(CourseEnrollment, CourseEnrollment.user_id == User.id)
            .where(
                CourseEnrollment.course_id == course_id,
                CourseEnrollment.contextual_role == "STUDENT",
                CourseEnrollment.enrollment_status == "ACTIVE",
            )
        )
        student_by_code: Dict[str, Any] = {}
        for uid, ucode, fname, email in enroll_res.all():
            if ucode:
                student_by_code[ucode.strip().upper()] = (uid, ucode, fname)
            student_by_code[email.strip().upper()] = (uid, ucode or email, fname)

        col_res = await self.db.execute(
            select(GradebookColumn, GradebookGroup)
            .join(GradebookGroup, GradebookColumn.group_id == GradebookGroup.id)
            .where(GradebookColumn.course_id == course_id, GradebookColumn.is_active.is_(True))
        )
        col_by_title: Dict[str, GradebookColumn] = {
            col.title.strip().lower(): col for col, _ in col_res.all()
        }

        ignored_headers = {code_header.lower(), "họ và tên", "ho va ten", "full_name", "email"}
        score_headers = [h for h in headers if h.strip().lower() not in ignored_headers]

        valid_items: List[Dict[str, Any]] = []
        errors: List[Dict[str, Any]] = []

        for idx, row in enumerate(rows, start=2):
            raw_code = row.get(code_header, "").strip()
            if not raw_code:
                errors.append({"row": idx, "message": "Thiếu Mã sinh viên."})
                continue
            student_info = student_by_code.get(raw_code.upper())
            if student_info is None:
                errors.append({"row": idx, "message": f"Không tìm thấy sinh viên '{raw_code}' trong lớp."})
                continue
            uid, ucode, fname = student_info

            for h in score_headers:
                raw_val = row.get(h, "").strip()
                if raw_val == "":
                    continue
                try:
                    score = float(raw_val.replace(",", "."))
                except ValueError:
                    errors.append({"row": idx, "message": f"Điểm cột '{h}' không hợp lệ: '{raw_val}'."})
                    continue

                col = col_by_title.get(h.strip().lower())
                cat_key = LABEL_TO_CATEGORY.get(h.strip().lower())
                if col is None and cat_key is None:
                    errors.append({"row": idx, "message": f"Không nhận diện được cột điểm '{h}'."})
                    continue

                max_allowed = float(col.max_points) if col is not None else 10.0
                if score < 0 or score > max_allowed:
                    errors.append(
                        {"row": idx, "message": f"Điểm cột '{h}' phải nằm trong khoảng 0 đến {max_allowed}: {score}."}
                    )
                    continue

                valid_items.append(
                    {
                        "row": idx,
                        "user_id": str(uid),
                        "user_code": ucode,
                        "full_name": fname,
                        "column_id": str(col.id) if col else None,
                        "category_key": cat_key,
                        "column_title": col.title if col else CATEGORY_LABELS[cat_key],
                        "score": score,
                    }
                )

        return {
            "total_rows": len(rows),
            "valid_count": len(valid_items),
            "error_count": len(errors),
            "items": valid_items,
            "errors": errors,
        }

    async def confirm_import(
        self,
        course_id: uuid.UUID,
        items: List[Dict[str, Any]],
        source_type: str,
        actor: User,
    ) -> Dict[str, Any]:
        public_api = GradebookPublicService(self.db)
        updated_count = 0
        source_label = (source_type or "IMPORT").strip()[:20].upper() or "IMPORT"
        if source_label not in {"SYSTEM", "MANUAL", "IMPORT", "EXCEL", "CSV", "SPEEDGRADER"}:
            source_label = "IMPORT"

        for item in items:
            col_id_str = item.get("column_id")
            cat_key = item.get("category_key")
            if col_id_str:
                col_id = uuid.UUID(str(col_id_str))
            elif cat_key:
                col = await self.templates.ensure_manual_column(course_id, str(cat_key))
                col_id = col.id
            else:
                continue

            student_id = uuid.UUID(str(item["user_id"]))
            score = Decimal(str(item["score"]))
            await public_api.upsert_published_score(
                course_id=course_id,
                column_id=col_id,
                user_id=student_id,
                score=score,
                source_type=source_label,
                actor_id=actor.id,
                reason="Nhập điểm từ tệp bảng tính",
            )
            updated_count += 1

        await self.db.commit()
        return {"updated_count": updated_count, "source_type": source_label}
