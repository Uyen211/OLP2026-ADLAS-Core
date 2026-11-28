# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def read_dashboard_progress(db: AsyncSession, course_id: UUID, student_id: UUID):
    rows = await db.execute(
        text("""
            SELECT m.id, m.title, mat.id, COALESCE(p.is_completed, FALSE)
            FROM learning.modules m
            LEFT JOIN learning.learning_materials mat
              ON mat.module_id = m.id AND mat.is_published AND mat.is_mandatory
            LEFT JOIN learning.student_material_progress p
              ON p.material_id = mat.id AND p.user_id = :student_id
            WHERE m.course_id = :course_id AND m.is_published
            ORDER BY m.order_index, m.id, mat.id
        """),
        {"course_id": course_id, "student_id": student_id},
    )
    return rows.all()
