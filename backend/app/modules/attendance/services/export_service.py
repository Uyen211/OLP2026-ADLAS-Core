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

"""Spreadsheet and CSV export builders for Attendance."""

import csv
from datetime import datetime, timezone
import io
import uuid

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def _fetch_export_rows(db: AsyncSession, course_id: uuid.UUID):
    return (
        await db.execute(
            text(
                """SELECT s.title,s.starts_at,u.user_code,u.full_name,COALESCE(r.status,'ABSENT_UNEXCUSED') status,
                r.check_in_method,r.checked_in_at FROM attendance.sessions s JOIN course.course_enrollments e ON e.course_id=s.course_id
                JOIN identity.users u ON u.id=e.user_id LEFT JOIN attendance.records r ON r.session_id=s.id AND r.student_id=e.user_id
                WHERE s.course_id=:c AND e.contextual_role='STUDENT' AND e.enrollment_status='ACTIVE' ORDER BY s.starts_at,u.full_name"""
            ),
            {"c": course_id},
        )
    ).all()


def _sanitize_cell(value):
    if isinstance(value, datetime) and value.tzinfo:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    if isinstance(value, str) and value.startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


async def export_course_xlsx(db: AsyncSession, course_id: uuid.UUID) -> bytes:
    from openpyxl import Workbook
    from openpyxl.utils import get_column_letter

    rows = await _fetch_export_rows(db, course_id)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Attendance"
    sheet.append(["Phiên", "Thời gian (UTC)", "Mã SV", "Sinh viên", "Trạng thái", "Cách điểm danh", "Thời điểm (UTC)"])
    for row in rows:
        sheet.append([_sanitize_cell(value) for value in row])
    for col in sheet.columns:
        sheet.column_dimensions[get_column_letter(col[0].column)].width = min(
            34, max(14, max(len(str(cell.value or "")) for cell in col) + 2)
        )
    output = io.BytesIO()
    workbook.save(output)
    return output.getvalue()


async def export_course_csv(db: AsyncSession, course_id: uuid.UUID) -> bytes:
    rows = await _fetch_export_rows(db, course_id)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Phiên", "Thời gian (UTC)", "Mã SV", "Sinh viên", "Trạng thái", "Cách điểm danh", "Thời điểm (UTC)"])
    for row in rows:
        writer.writerow([str(_sanitize_cell(v) or "") for v in row])
    return ("\ufeff" + buf.getvalue()).encode("utf-8")
