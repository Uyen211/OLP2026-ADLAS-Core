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

"""Gradebook cell editing and cell audit history service."""

from datetime import datetime, timezone
from decimal import Decimal
from typing import List
import uuid

from sqlalchemy import select

from app.modules.gradebook.models import CourseFinalGrade, Grade, GradeAuditLog
from app.modules.gradebook.schemas import GradeCellUpdate, GradeCellUpdateResponse, GradeHistoryItem
from app.modules.gradebook.services.base_helper import GradebookBaseHelper
from app.modules.gradebook.services.calculation_service import GradebookCalculationService
from app.modules.system.models import User


class GradeCellService(GradebookBaseHelper):
    """Handles manual gradebook cell edits and history queries."""

    async def update_cell(
        self, course_id: uuid.UUID, payload: GradeCellUpdate, actor: User
    ) -> GradeCellUpdateResponse:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        await self.assert_unlocked(course_id)
        column = await self.repo.get_column(payload.column_id, for_update=True)
        if column is None or column.course_id != course_id or not column.is_active:
            raise self.error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm đang hoạt động.")
        students = await self.course_public.list_active_students(course_id)
        if payload.user_id not in {student.user_id for student in students}:
            raise self.error(404, "E-GB-STUDENT", "Không tìm thấy sinh viên đang học môn này.")
        if payload.official_score is not None and payload.official_score > Decimal(str(column.max_points)):
            raise self.error(422, "E-CALC-02", "Điểm phải nằm trong thang 0 đến điểm tối đa của cột.")
        grade = await self.repo.get_grade(column.id, payload.user_id, for_update=True)
        current_version = grade.version if grade else 0
        if payload.expected_version != current_version:
            raise self.error(409, "E-GB-VERSION", "Ô điểm đã được cập nhật. Tải lại giá trị mới nhất trước khi lưu.")
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise self.error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể chỉnh sửa điểm.")

        old_score = None if grade is None or grade.official_score is None else Decimal(str(grade.official_score))
        if grade is None:
            grade = Grade(column_id=column.id, user_id=payload.user_id, version=0)
            self.db.add(grade)
        grade.official_score = payload.official_score
        grade.graded_by = actor.id
        grade.graded_at = datetime.now(timezone.utc)
        grade.source_type = "MANUAL"
        grade.source_ref = None
        grade.version = current_version + 1
        grade.is_overridden = grade.proposed_ai_score is not None or old_score != payload.official_score
        grade.override_reason = payload.reason
        await self.db.flush()
        await self.repo.add_audit(
            actor_id=actor.id,
            course_id=course_id,
            student_id=payload.user_id,
            column_id=column.id,
            grade_id=grade.id,
            action_type="SCORE_CLEARED" if payload.official_score is None else "SCORE_UPDATED",
            entity_name="Grade",
            entity_id=grade.id,
            old_score=old_score,
            new_score=payload.official_score,
            old_values={"version": current_version},
            new_values={"version": grade.version, "is_overridden": grade.is_overridden},
            reason=payload.reason,
            correlation_id=payload.correlation_id,
        )
        await self.repo.enqueue_outbox_event(
            "gradebook.grade.updated", "Grade", grade.id,
            {
                "course_id": str(course_id), "column_id": str(column.id), "user_id": str(payload.user_id),
                "official_score": None if payload.official_score is None else str(payload.official_score),
                "version": grade.version,
            },
        )
        calc = GradebookCalculationService(self.db, self.repo)
        await calc.recalculate_student(course_id, payload.user_id, triggered_by="GRADE_UPDATED")
        await self.db.flush()
        await self.db.commit()
        final = await self.db.get(CourseFinalGrade, (course_id, payload.user_id))
        category_scores = None
        if final is not None and final.category_scores:
            category_scores = {
                k: None if v is None else Decimal(str(v))
                for k, v in final.category_scores.items()
            }
        return GradeCellUpdateResponse(
            grade_id=grade.id,
            column_id=column.id,
            user_id=payload.user_id,
            official_score=payload.official_score,
            version=grade.version,
            total_score_10=None if final is None else final.total_score_10,
            category_scores=category_scores,
            letter_grade=None if final is None else final.letter_grade,
            gpa_4=None if final is None else final.gpa_4,
        )

    async def get_history(
        self, course_id: uuid.UUID, user_id: uuid.UUID, column_id: uuid.UUID, actor: User
    ) -> List[GradeHistoryItem]:
        await self.course_info(course_id)
        await self.assert_instructor(course_id, actor)
        column = await self.repo.get_column(column_id)
        if column is None or column.course_id != course_id:
            raise self.error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm trong môn học.")
        result = await self.db.execute(
            select(GradeAuditLog)
            .where(GradeAuditLog.course_id == course_id, GradeAuditLog.student_id == user_id, GradeAuditLog.column_id == column_id)
            .order_by(GradeAuditLog.created_at.desc())
        )
        return [
            GradeHistoryItem(
                id=item.id,
                action_type=item.action_type,
                old_score=item.old_score,
                new_score=item.new_score,
                reason=item.reason,
                actor_id=item.actor_id,
                created_at=item.created_at,
            )
            for item in result.scalars().all()
        ]
