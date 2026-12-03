# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Gradebook publication status, student view, and final lock workflows."""

from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import json
import uuid

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.course.enums import ContextualRole
from app.modules.course.exceptions import CourseForbiddenException
from app.modules.course.public_api import CoursePublicService
from app.modules.gradebook.models import (
    CourseFinalGrade,
    CourseGradebookLock,
    Grade,
    GradeAuditLog,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.repository import GradebookRepository
from app.modules.gradebook.schemas import (
    ColumnPostRequest,
    ColumnPublicationResponse,
    GradebookLockRequest,
    GradebookLockResponse,
    GradebookPublicationStatusResponse,
    StudentGradebookResponse,
    StudentPublishedGradeColumn,
)
from app.modules.gradebook.services.base_helper import GradebookBaseHelper
from app.modules.gradebook.services.breakdown_service import GradebookBreakdownService
from app.modules.system.models import OutboxEvent, User


class GradebookPublicationLockService:
    """Manages publication status, student gradebook visibility, and course locking."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = GradebookRepository(db)
        self.course_public = CoursePublicService(db)
        self._helper = GradebookBaseHelper(db, self.repo)

    @staticmethod
    def error(status: int, code: str, message: str) -> HTTPException:
        return HTTPException(status_code=status, detail={"code": code, "message": message})

    @staticmethod
    def effective_locked(lock: CourseGradebookLock | None) -> bool:
        if lock is None:
            return False
        expires = lock.unlock_expires_at
        return bool(lock.is_locked or (expires is not None and expires <= datetime.now(timezone.utc)))

    async def authorize_instructor(self, course_id: uuid.UUID, actor: User) -> None:
        await self._helper.course_info(course_id)
        await self._helper.assert_instructor(course_id, actor)

    async def audit(
        self,
        *,
        actor_id: uuid.UUID,
        course_id: uuid.UUID,
        action: str,
        entity_name: str,
        entity_id: uuid.UUID,
        old_values=None,
        new_values=None,
        reason: str | None = None,
        correlation_id: str | None = None,
    ) -> None:
        self.db.add(GradeAuditLog(
            actor_id=actor_id, course_id=course_id, action_type=action,
            entity_name=entity_name, entity_id=entity_id, old_values=old_values,
            new_values=new_values, reason=reason, correlation_id=correlation_id,
        ))

    async def outbox(self, event_type: str, aggregate: uuid.UUID, payload: dict) -> None:
        self.db.add(OutboxEvent(
            event_type=event_type, aggregate_type="Gradebook", aggregate_id=aggregate,
            payload=payload, status="PENDING",
        ))

    async def _graded_count(self, column_id: uuid.UUID) -> int:
        result = await self.db.execute(select(func.count(Grade.id)).where(
            Grade.column_id == column_id, Grade.official_score.is_not(None),
        ))
        return int(result.scalar() or 0)

    async def publication_status(self, course_id: uuid.UUID, actor: User) -> GradebookPublicationStatusResponse:
        await self.authorize_instructor(course_id, actor)
        lock = await self.repo.get_course_lock(course_id)
        version = await self.repo.get_structure_version(course_id)
        columns_result = await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == course_id,
            GradebookColumn.is_active.is_(True),
        ).order_by(GradebookColumn.title, GradebookColumn.id))
        students = await self.course_public.list_active_students(course_id)
        total = len(students)
        columns = [
            ColumnPublicationResponse(
                column_id=column.id, title=column.title, is_muted=column.is_muted,
                version=column.version, graded_count=await self._graded_count(column.id),
                total_students=total,
            )
            for column in columns_result.scalars().all()
        ]
        return GradebookPublicationStatusResponse(
            course_id=course_id, is_locked=self.effective_locked(lock),
            locked_at=lock.locked_at if lock else None, locked_by=lock.locked_by if lock else None,
            unlock_expires_at=lock.unlock_expires_at if lock else None,
            lock_version=lock.lock_version if lock else 0,
            structure_version=version.structure_version if version else 1,
            columns=columns,
        )

    async def student_gradebook(self, course_id: uuid.UUID, actor: User) -> StudentGradebookResponse:
        course = await self.course_public.get_course_info(course_id)
        if course is None:
            raise self.error(404, "E-GB-404", "Không tìm thấy môn học.")
        try:
            await self.course_public.assert_course_role(
                course_id=course_id, user_id=actor.id,
                allowed_roles={ContextualRole.STUDENT, ContextualRole.INSTRUCTOR, ContextualRole.TA},
                is_admin=True,
            )
        except CourseForbiddenException as exc:
            raise self.error(403, "E-GB-403", "Bạn không có quyền xem sổ điểm sinh viên của môn học này.") from exc
        column_result = await self.db.execute(
            select(GradebookColumn, GradebookGroup)
            .join(GradebookGroup, GradebookGroup.id == GradebookColumn.group_id)
            .where(
                GradebookColumn.course_id == course_id,
                GradebookColumn.is_active.is_(True),
                GradebookGroup.is_active.is_(True),
            )
            .order_by(GradebookGroup.group_name, GradebookColumn.title)
        )
        visible = list(column_result.all())
        grade_result = await self.db.execute(select(Grade).where(
            Grade.user_id == actor.id,
            Grade.column_id.in_([column.id for column, _ in visible]) if visible else False,
        ))
        grades = {grade.column_id: grade for grade in grade_result.scalars().all()}
        columns = [
            StudentPublishedGradeColumn(
                column_id=column.id, title=column.title, group_name=group.group_name,
                max_points=Decimal(str(column.max_points)),
                official_score=None if grades.get(column.id) is None else grades[column.id].official_score,
                instructor_feedback=None if grades.get(column.id) is None else grades[column.id].instructor_feedback,
                graded_at=None if grades.get(column.id) is None else grades[column.id].graded_at,
            )
            for column, group in visible
        ]
        from app.modules.gradebook.calculation import calculate_provisional_category_scores
        from app.modules.gradebook.services.calculation_service import GradebookCalculationService

        active_groups = [g for g in await self.repo.list_groups(course_id) if g.is_active]
        categories_cfg = await self.repo.list_categories(course_id)
        calc_inputs = GradebookCalculationService.as_calc_inputs(
            active_groups, [col for col, _ in visible], grades
        )
        provisional_cats = calculate_provisional_category_scores(calc_inputs)
        cat_labels = {
            "attendance": "Chuyên cần",
            "assignments": "Bài tập",
            "midterm": "Giữa kỳ",
            "final": "Cuối kỳ",
        }
        cat_weight_map = {c.category_key: Decimal(str(c.weight_percent)) for c in categories_cfg}
        category_summaries = [
            {
                "category_key": key,
                "label": cat_labels[key],
                "weight_percent": cat_weight_map.get(key, Decimal("0")),
                "score_10": provisional_cats.get(key),
            }
            for key in ("attendance", "assignments", "midterm", "final")
        ]
        provisional_total = None
        if any(provisional_cats.get(k) is not None for k in ("attendance", "assignments", "midterm", "final")):
            weighted_sum = sum(
                (
                    (provisional_cats.get(k) or Decimal("0"))
                    * cat_weight_map.get(k, Decimal("0"))
                    / Decimal("100")
                    for k in ("attendance", "assignments", "midterm", "final")
                    if provisional_cats.get(k) is not None
                ),
                Decimal("0"),
            )
            provisional_total = weighted_sum.quantize(Decimal("0.01"))

        final_result = await self.db.execute(select(CourseFinalGrade).where(
            CourseFinalGrade.course_id == course_id, CourseFinalGrade.user_id == actor.id,
        ))
        final = final_result.scalar_one_or_none()
        computed_total = None if final is None else (
            final.official_total_score_10 if final.official_total_score_10 is not None
            else (final.system_total_score_10 if final.system_total_score_10 is not None else final.total_score_10)
        )
        effective_total = computed_total if computed_total is not None else provisional_total
        is_provisional = True if (final is None or final.is_provisional or computed_total is None) else False
        final_visible = effective_total is not None
        lock = await self.repo.get_course_lock(course_id)
        is_locked = self.effective_locked(lock)
        message = (
            "Điểm tổng kết tạm tính đang được cộng dồn theo các cột điểm đã có (các cột chưa có điểm tạm tính 0)."
            if final_visible and is_provisional else (
                "Điểm tổng kết sẽ hiển thị khi môn học có cấu trúc và điểm thành phần."
                if not final_visible else None
            )
        )
        return StudentGradebookResponse(
            course_id=course_id, course_name=course.name, is_locked=is_locked,
            final_grade_visible=final_visible,
            is_provisional=is_provisional,
            total_score_10=effective_total,
            letter_grade=final.letter_grade if (final is not None and not is_provisional) else None,
            category_summaries=category_summaries,
            columns=columns, hidden_column_count=0, message=message,
        )

    async def set_column_muted(
        self, course_id: uuid.UUID, column_id: uuid.UUID,
        payload: ColumnPostRequest, actor: User, *, muted: bool,
    ) -> ColumnPublicationResponse:
        await self.authorize_instructor(course_id, actor)
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if self.effective_locked(lock):
            raise self.error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể đổi trạng thái công bố.")
        column = await self.repo.get_column(column_id, for_update=True)
        if column is None or column.course_id != course_id or not column.is_active:
            raise self.error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm đang hoạt động.")
        if column.version != payload.expected_version:
            raise self.error(409, "E-GB-VERSION", "Cột điểm đã thay đổi ở phiên khác. Tải lại trạng thái mới nhất.")
        prior = column.is_muted
        if prior != muted:
            column.is_muted = muted
            column.version += 1
            await self.audit(
                actor_id=actor.id, course_id=course_id,
                action="GRADE_COLUMN_MUTED" if muted else "GRADE_COLUMN_POSTED",
                entity_name="GradebookColumn", entity_id=column.id,
                old_values={"is_muted": prior, "version": payload.expected_version},
                new_values={"is_muted": muted, "version": column.version,
                            "notify_students": payload.notify_students if not muted else False},
            )
            if not muted:
                grade_rows = (await self.db.execute(select(Grade).where(Grade.column_id == column.id))).scalars().all()
                for g in grade_rows:
                    g.published_score = g.official_score
                    g.published_feedback = g.instructor_feedback
                    g.published_rubric_scores = g.rubric_scores
                    g.published_at = g.graded_at
                    if column.item_type == "EXAMINATION" and g.source_ref is not None:
                        g.published_attempt_id = g.source_ref
                await self.outbox("gradebook.column.posted", column.id, {
                    "course_id": str(course_id), "column_id": str(column.id),
                    "notify_students": payload.notify_students,
                })
        students = await self.course_public.list_active_students(course_id)
        result = ColumnPublicationResponse(
            column_id=column.id, title=column.title, is_muted=column.is_muted,
            version=column.version, graded_count=await self._graded_count(column.id),
            total_students=len(students),
        )
        await self.db.commit()
        return result

    async def lock_gradebook(
        self, course_id: uuid.UUID, payload: GradebookLockRequest, actor: User
    ) -> GradebookLockResponse:
        await self.authorize_instructor(course_id, actor)
        if payload.confirmation_text != "KHOA DIEM":
            raise self.error(422, "E-GB-CONFIRM", "Cụm từ xác nhận phải khớp chính xác KHOA DIEM.")
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if self.effective_locked(lock):
            raise self.error(409, "E-GB-LOCKED", "Sổ điểm đã được khóa hoặc đang ở thời hạn mở khóa khẩn cấp đã hết.")
        version = await self.repo.get_structure_version(course_id)
        current_structure_version = version.structure_version if version else 1
        if payload.expected_version != current_structure_version:
            raise self.error(409, "E-GB-VERSION", "Cấu trúc sổ điểm đã thay đổi. Tải lại trước khi khóa.")
        await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == course_id, GradebookColumn.is_active.is_(True),
        ).with_for_update())
        status = await self.publication_status(course_id, actor)
        muted = [column.title for column in status.columns if column.is_muted]
        if muted:
            raise self.error(422, "E-GB-MUTED", f"Cần công bố tất cả cột điểm trước khi khóa: {', '.join(muted[:5])}.")
        page = await GradebookBreakdownService(self.db, self.repo).get_gradebook(course_id, actor)
        if not page.students:
            raise self.error(422, "E-GB-EMPTY", "Không thể khóa sổ điểm chưa có sinh viên.")
        if not page.is_ready or any(student.is_provisional for student in page.students):
            raise self.error(422, "E-GB-INCOMPLETE", "Cần hoàn chỉnh trọng số và điểm của toàn bộ sinh viên trước khi khóa.")
        finals_result = await self.db.execute(select(CourseFinalGrade).where(
            CourseFinalGrade.course_id == course_id,
        ).with_for_update())
        for final in finals_result.scalars().all():
            final.official_total_score_10 = final.system_total_score_10 or final.total_score_10
            final.status = "OFFICIAL"
        now = datetime.now(timezone.utc)
        snapshot = {
            "course_id": str(course_id), "structure_version": current_structure_version,
            "students": [
                {
                    "user_id": str(row.user_id), "total_score_10": str(row.total_score_10),
                    "letter_grade": row.letter_grade,
                    "cells": {
                        str(key): {"score": None if cell.official_score is None else str(cell.official_score), "version": cell.version}
                        for key, cell in sorted(row.cells.items())
                    },
                }
                for row in sorted(page.students, key=lambda item: str(item.user_id))
            ],
        }
        snapshot_hash = hashlib.sha256(json.dumps(snapshot, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
        if lock is None:
            lock = CourseGradebookLock(course_id=course_id, lock_version=0)
            self.db.add(lock)
            await self.db.flush()
        lock.is_locked = True
        lock.locked_at = now
        lock.locked_by = actor.id
        lock.unlock_expires_at = None
        lock.lock_version += 1
        lock.snapshot_sha256 = snapshot_hash
        scores = [row.total_score_10 for row in page.students if row.total_score_10 is not None]
        pass_count = sum(1 for row in page.students if row.letter_grade not in (None, "F") and row.hurdle_status != "FAILED")
        fail_count = len(page.students) - pass_count
        average = sum(scores, Decimal("0")) / len(scores) if scores else None
        await self.audit(
            actor_id=actor.id, course_id=course_id, action="GRADEBOOK_LOCKED",
            entity_name="CourseGradebookLock", entity_id=course_id,
            new_values={"lock_version": lock.lock_version, "snapshot_sha256": snapshot_hash, "structure_version": current_structure_version},
            reason="Poka-Yoke confirmation KHOA DIEM",
        )
        await self.outbox("gradebook.course.locked", course_id, {
            "course_id": str(course_id), "lock_version": lock.lock_version, "snapshot_sha256": snapshot_hash,
        })
        await self.db.commit()
        return GradebookLockResponse(
            course_id=course_id, is_locked=True, locked_at=now, locked_by=actor.id,
            lock_version=lock.lock_version, snapshot_sha256=snapshot_hash,
            total_students=len(page.students), pass_count=pass_count, fail_count=fail_count,
            average_score_10=None if average is None else average.quantize(Decimal("0.1")),
        )
