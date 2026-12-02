# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Transactional publication, final-lock, and emergency-unlock workflows."""

from datetime import datetime, timedelta, timezone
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
    CourseFinalGrade, CourseGradebookLock, CourseGradebookVersion, Grade, GradeAuditLog,
    GradebookColumn, GradebookGroup, GradebookUnlockRequest as UnlockRequestModel,
)
from app.modules.gradebook.repository import GradebookRepository
from app.modules.gradebook.schemas import (
    ColumnPostRequest, ColumnPublicationResponse, GradebookLockRequest,
    GradebookLockResponse, GradebookPublicationStatusResponse,
    GradebookUnlockDecisionRequest, GradebookUnlockRequestCreate,
    GradebookUnlockRequestResponse, StudentGradebookResponse,
    StudentPublishedGradeColumn,
)
from app.modules.gradebook.service import GradebookService
from app.modules.system.models import OutboxEvent, User


class GradebookPublicationService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = GradebookRepository(db)
        self.course_public = CoursePublicService(db)

    @staticmethod
    def _error(status: int, code: str, message: str) -> HTTPException:
        return HTTPException(status_code=status, detail={"code": code, "message": message})

    @staticmethod
    def _effective_locked(lock: CourseGradebookLock | None) -> bool:
        if lock is None:
            return False
        expires = lock.unlock_expires_at
        return bool(lock.is_locked or (expires is not None and expires <= datetime.now(timezone.utc)))

    async def _authorize_instructor(self, course_id: uuid.UUID, actor: User) -> None:
        await GradebookService(self.db)._course_info(course_id)
        await GradebookService(self.db)._assert_instructor(course_id, actor)

    async def _audit(self, *, actor_id: uuid.UUID, course_id: uuid.UUID, action: str,
                     entity_name: str, entity_id: uuid.UUID, old_values=None, new_values=None,
                     reason: str | None = None, correlation_id: str | None = None) -> None:
        self.db.add(GradeAuditLog(
            actor_id=actor_id, course_id=course_id, action_type=action,
            entity_name=entity_name, entity_id=entity_id, old_values=old_values,
            new_values=new_values, reason=reason, correlation_id=correlation_id,
        ))

    async def _outbox(self, event_type: str, aggregate: uuid.UUID, payload: dict) -> None:
        self.db.add(OutboxEvent(
            event_type=event_type, aggregate_type="Gradebook", aggregate_id=aggregate,
            payload=payload, status="PENDING",
        ))

    async def _counts(self, column_id: uuid.UUID, total: int) -> int:
        result = await self.db.execute(select(func.count(Grade.id)).where(
            Grade.column_id == column_id, Grade.official_score.is_not(None),
        ))
        return int(result.scalar() or 0)

    async def publication_status(self, course_id: uuid.UUID, actor: User) -> GradebookPublicationStatusResponse:
        await self._authorize_instructor(course_id, actor)
        lock = await self.repo.get_course_lock(course_id)
        version = await self.repo.get_structure_version(course_id)
        columns_result = await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == course_id,
            GradebookColumn.is_active.is_(True),
        ).order_by(GradebookColumn.title, GradebookColumn.id))
        students = await self.course_public.list_active_students(course_id)
        total = len(students)
        columns = []
        for column in columns_result.scalars().all():
            columns.append(ColumnPublicationResponse(
                column_id=column.id, title=column.title, is_muted=column.is_muted,
                version=column.version, graded_count=await self._counts(column.id, total),
                total_students=total,
            ))
        return GradebookPublicationStatusResponse(
            course_id=course_id, is_locked=self._effective_locked(lock),
            locked_at=lock.locked_at if lock else None, locked_by=lock.locked_by if lock else None,
            unlock_expires_at=lock.unlock_expires_at if lock else None,
            lock_version=lock.lock_version if lock else 0,
            structure_version=version.structure_version if version else 1,
            columns=columns,
        )

    async def student_gradebook(self, course_id: uuid.UUID, actor: User) -> StudentGradebookResponse:
        course = await self.course_public.get_course_info(course_id)
        if course is None:
            raise self._error(404, "E-GB-404", "Không tìm thấy môn học.")
        try:
            await self.course_public.assert_course_role(
                course_id=course_id, user_id=actor.id,
                allowed_roles={ContextualRole.STUDENT}, is_admin=False,
            )
        except CourseForbiddenException as exc:
            raise self._error(403, "E-GB-403", "Bạn không có quyền xem sổ điểm sinh viên của môn học này.") from exc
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
        rows = column_result.all()
        visible = [(column, group) for column, group in rows if not column.is_muted]
        hidden_count = len(rows) - len(visible)
        grade_result = await self.db.execute(select(Grade).where(
            Grade.user_id == actor.id,
            Grade.column_id.in_([column.id for column, _ in visible]) if visible else False,
        ))
        grades = {grade.column_id: grade for grade in grade_result.scalars().all()}
        columns = [
            StudentPublishedGradeColumn(
                column_id=column.id, title=column.title, group_name=group.group_name,
                max_points=Decimal(str(column.max_points)),
                official_score=None if grades.get(column.id) is None else grades[column.id].published_score,
                instructor_feedback=None if grades.get(column.id) is None else grades[column.id].published_feedback,
                graded_at=None if grades.get(column.id) is None else grades[column.id].published_at,
            )
            for column, group in visible
        ]
        final_result = await self.db.execute(select(CourseFinalGrade).where(
            CourseFinalGrade.course_id == course_id, CourseFinalGrade.user_id == actor.id,
        ))
        final = final_result.scalar_one_or_none()
        final_visible = hidden_count == 0 and final is not None and not final.is_provisional
        lock = await self.repo.get_course_lock(course_id)
        is_locked = self._effective_locked(lock)
        message = (
            "Giảng viên đang chấm bài; một số cột điểm chưa được công bố."
            if hidden_count else (
                "Điểm tổng kết sẽ hiển thị khi sổ điểm hoàn tất và được công bố."
                if not final_visible else None
            )
        )
        return StudentGradebookResponse(
            course_id=course_id, course_name=course.name, is_locked=is_locked,
            final_grade_visible=final_visible,
            total_score_10=(final.official_total_score_10 or final.system_total_score_10 or final.total_score_10)
            if final_visible else None,
            letter_grade=final.letter_grade if final_visible else None,
            columns=columns, hidden_column_count=hidden_count, message=message,
        )

    async def set_column_muted(self, course_id: uuid.UUID, column_id: uuid.UUID,
                               payload: ColumnPostRequest, actor: User, *, muted: bool) -> ColumnPublicationResponse:
        await self._authorize_instructor(course_id, actor)
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if self._effective_locked(lock):
            raise self._error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể đổi trạng thái công bố.")
        column = await self.repo.get_column(column_id, for_update=True)
        if column is None or column.course_id != course_id or not column.is_active:
            raise self._error(404, "E-GB-COLUMN", "Không tìm thấy cột điểm đang hoạt động.")
        if column.version != payload.expected_version:
            raise self._error(409, "E-GB-VERSION", "Cột điểm đã thay đổi ở phiên khác. Tải lại trạng thái mới nhất.")
        prior = column.is_muted
        if not muted:
            # Capture published snapshot transactionally on post so subsequent autosaves do not leak.
            now_pub = datetime.now(timezone.utc)
            column_grades_result = await self.db.execute(
                select(Grade).where(Grade.column_id == column.id)
            )
            for grade_row in column_grades_result.scalars().all():
                grade_row.published_score = grade_row.official_score
                grade_row.published_rubric_scores = grade_row.rubric_scores
                grade_row.published_feedback = grade_row.instructor_feedback
                grade_row.published_at = now_pub
                if grade_row.source_type == "EXAMINATION" and grade_row.source_ref is not None:
                    grade_row.published_attempt_id = grade_row.source_ref
        if prior != muted:
            column.is_muted = muted
            column.version += 1
            await self._audit(
                actor_id=actor.id, course_id=course_id,
                action="GRADE_COLUMN_MUTED" if muted else "GRADE_COLUMN_POSTED",
                entity_name="GradebookColumn", entity_id=column.id,
                old_values={"is_muted": prior, "version": payload.expected_version},
                new_values={"is_muted": muted, "version": column.version,
                            "notify_students": payload.notify_students if not muted else False},
            )
            if not muted:
                await self._outbox("gradebook.column.posted", column.id, {
                    "course_id": str(course_id), "column_id": str(column.id),
                    "notify_students": payload.notify_students,
                })
        students = await self.course_public.list_active_students(course_id)
        result = ColumnPublicationResponse(
            column_id=column.id, title=column.title, is_muted=column.is_muted,
            version=column.version, graded_count=await self._counts(column.id, len(students)),
            total_students=len(students),
        )
        await self.db.commit()
        return result

    async def lock_gradebook(self, course_id: uuid.UUID, payload: GradebookLockRequest,
                             actor: User) -> GradebookLockResponse:
        await self._authorize_instructor(course_id, actor)
        if payload.confirmation_text != "KHOA DIEM":
            raise self._error(422, "E-GB-CONFIRM", "Cụm từ xác nhận phải khớp chính xác KHOA DIEM.")
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if self._effective_locked(lock):
            raise self._error(409, "E-GB-LOCKED", "Sổ điểm đã được khóa hoặc đang ở thời hạn mở khóa khẩn cấp đã hết.")
        version = await self.repo.get_structure_version(course_id)
        current_structure_version = version.structure_version if version else 1
        if payload.expected_version != current_structure_version:
            raise self._error(409, "E-GB-VERSION", "Cấu trúc sổ điểm đã thay đổi. Tải lại trước khi khóa.")
        await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == course_id,
            GradebookColumn.is_active.is_(True),
        ).with_for_update())
        status = await self.publication_status(course_id, actor)
        muted = [column.title for column in status.columns if column.is_muted]
        if muted:
            raise self._error(422, "E-GB-MUTED", f"Cần công bố tất cả cột điểm trước khi khóa: {', '.join(muted[:5])}.")
        page = await GradebookService(self.db).get_gradebook(course_id, actor)
        if not page.students:
            raise self._error(422, "E-GB-EMPTY", "Không thể khóa sổ điểm chưa có sinh viên.")
        if not page.is_ready or any(student.is_provisional for student in page.students):
            raise self._error(422, "E-GB-INCOMPLETE", "Cần hoàn chỉnh trọng số và điểm của toàn bộ sinh viên trước khi khóa.")
        # Cut over the target B6 contract at the single publication boundary:
        # every locked row gets an official snapshot, while legacy total_score
        # remains untouched for compatibility.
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
                {"user_id": str(row.user_id), "total_score_10": str(row.total_score_10),
                 "letter_grade": row.letter_grade, "cells": {
                     str(key): {"score": None if cell.official_score is None else str(cell.official_score), "version": cell.version}
                     for key, cell in sorted(row.cells.items())
                 }}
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
        await self._audit(actor_id=actor.id, course_id=course_id, action="GRADEBOOK_LOCKED",
                          entity_name="CourseGradebookLock", entity_id=course_id,
                          new_values={"lock_version": lock.lock_version, "snapshot_sha256": snapshot_hash,
                                      "structure_version": current_structure_version},
                          reason="Poka-Yoke confirmation KHOA DIEM")
        await self._outbox("gradebook.course.locked", course_id, {
            "course_id": str(course_id), "lock_version": lock.lock_version,
            "snapshot_sha256": snapshot_hash,
        })
        await self.db.commit()
        return GradebookLockResponse(
            course_id=course_id, is_locked=True, locked_at=now, locked_by=actor.id,
            lock_version=lock.lock_version, snapshot_sha256=snapshot_hash,
            total_students=len(page.students), pass_count=pass_count, fail_count=fail_count,
            average_score_10=None if average is None else average.quantize(Decimal("0.1")),
        )

    async def request_unlock(self, course_id: uuid.UUID, payload: GradebookUnlockRequestCreate,
                             actor: User) -> GradebookUnlockRequestResponse:
        await self._authorize_instructor(course_id, actor)
        # Keep a single lock order with gradebook finalization and unlock decisions:
        # course advisory lock first, then the course lock row, then request rows.
        # Otherwise an unlock request can hold the lock row while an admin decision
        # holds the request row, leaving the two transactions waiting on each other.
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if not self._effective_locked(lock):
            raise self._error(409, "E-GB-NOT-LOCKED", "Chỉ có thể yêu cầu mở khóa khi sổ điểm đang khóa.")
        now = datetime.now(timezone.utc)
        expired_result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.course_id == course_id,
            UnlockRequestModel.status == "PENDING",
            UnlockRequestModel.expires_at <= now,
        ).with_for_update())
        for expired in expired_result.scalars().all():
            expired.status = "EXPIRED"
            expired.decided_at = now
            expired.decision_reason = "Request expired before administrative decision."
            await self._audit(actor_id=actor.id, course_id=course_id, action="GRADEBOOK_UNLOCK_EXPIRED",
                              entity_name="GradebookUnlockRequest", entity_id=expired.id,
                              old_values={"status": "PENDING"}, new_values={"status": "EXPIRED"},
                              reason=expired.decision_reason)
        pending_result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.course_id == course_id,
            UnlockRequestModel.status == "PENDING",
            UnlockRequestModel.expires_at > now,
        ).with_for_update())
        if pending_result.scalar_one_or_none():
            await self.db.commit()
            raise self._error(409, "E-GB-REQUEST-PENDING", "Môn học đã có yêu cầu mở khóa đang chờ xử lý.")
        request = UnlockRequestModel(
            course_id=course_id, requester_id=actor.id,
            reference_code=payload.reference_code.strip(), request_reason=payload.request_reason.strip(),
            status="PENDING", created_at=now, expires_at=now + timedelta(days=7),
        )
        self.db.add(request)
        await self.db.flush()
        await self._audit(actor_id=actor.id, course_id=course_id, action="GRADEBOOK_UNLOCK_REQUESTED",
                          entity_name="GradebookUnlockRequest", entity_id=request.id,
                          new_values={"reference_code": request.reference_code, "expires_at": request.expires_at.isoformat()},
                          reason=request.request_reason)
        await self.db.commit()
        return GradebookUnlockRequestResponse.model_validate(request)

    async def emergency_unlock(self, course_id: uuid.UUID, actor: User, reason: str):
        """Administrative emergency unlock contract (M0-01), with audit/outbox."""
        if str(getattr(actor, "system_role", "")).upper() not in {"ADMIN", "SUPER_ADMIN"}:
            raise self._error(403, "E-GB-ADMIN", "Chỉ quản trị viên được mở khóa khẩn cấp.")
        if len(reason.strip()) < 30:
            raise self._error(422, "E-GB-REASON", "Lý do mở khóa phải có ít nhất 30 ký tự.")
        lock = await self.repo.get_course_lock(course_id, for_update=True)
        if lock is None:
            raise self._error(404, "E-GB-LOCK-404", "Không tìm thấy trạng thái khóa của môn học.")
        now = datetime.now(timezone.utc)
        old = {"is_locked": bool(lock.is_locked), "lock_version": lock.lock_version}
        lock.is_locked = False
        lock.unlock_expires_at = now + timedelta(hours=24)
        lock.lock_version += 1
        await self._audit(actor_id=actor.id, course_id=course_id,
                          action="GRADEBOOK_EMERGENCY_UNLOCKED", entity_name="CourseGradebookLock",
                          entity_id=lock.id, old_values=old,
                          new_values={"is_locked": False, "unlock_expires_at": lock.unlock_expires_at.isoformat()},
                          reason=reason.strip())
        await self._outbox("gradebook.emergency_unlocked", course_id,
                           {"course_id": str(course_id), "expires_at": lock.unlock_expires_at.isoformat()})
        await self.db.commit()
        return {"course_id": course_id, "is_locked": False, "unlock_expires_at": lock.unlock_expires_at,
                "lock_version": lock.lock_version, "reason": reason.strip()}

    async def list_pending_unlocks(self, actor: User) -> list[GradebookUnlockRequestResponse]:
        if str(getattr(actor, "system_role", "")).upper() not in {"ADMIN", "SUPER_ADMIN"}:
            raise self._error(403, "E-GB-ADMIN", "Chỉ quản trị viên được xem yêu cầu mở khóa.")
        now = datetime.now(timezone.utc)
        result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.status == "PENDING", UnlockRequestModel.expires_at > now,
        ).order_by(UnlockRequestModel.created_at))
        return [GradebookUnlockRequestResponse.model_validate(item) for item in result.scalars().all()]

    async def decide_unlock(self, request_id: uuid.UUID, payload: GradebookUnlockDecisionRequest,
                            actor: User) -> GradebookUnlockRequestResponse:
        if str(getattr(actor, "system_role", "")).upper() not in {"ADMIN", "SUPER_ADMIN"}:
            raise self._error(403, "E-GB-ADMIN", "Chỉ quản trị viên được duyệt yêu cầu mở khóa.")
        course_result = await self.db.execute(select(UnlockRequestModel.course_id).where(
            UnlockRequestModel.id == request_id,
        ))
        course_id = course_result.scalar_one_or_none()
        if course_id is None:
            raise self._error(404, "E-GB-UNLOCK-404", "Không tìm thấy yêu cầu mở khóa.")
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        result = await self.db.execute(select(UnlockRequestModel).where(
            UnlockRequestModel.id == request_id,
        ).with_for_update())
        request = result.scalar_one_or_none()
        if request is None:
            raise self._error(404, "E-GB-UNLOCK-404", "Không tìm thấy yêu cầu mở khóa.")
        if request.status != "PENDING":
            raise self._error(409, "E-GB-UNLOCK-STATE", "Yêu cầu này đã được xử lý.")
        now = datetime.now(timezone.utc)
        if request.expires_at is not None and request.expires_at <= now:
            request.status = "EXPIRED"
            request.decided_at = now
            request.decision_reason = "Request expired before administrative decision."
            await self._audit(actor_id=actor.id, course_id=request.course_id, action="GRADEBOOK_UNLOCK_EXPIRED",
                              entity_name="GradebookUnlockRequest", entity_id=request.id,
                              old_values={"status": "PENDING"}, new_values={"status": "EXPIRED"},
                              reason=request.decision_reason)
            await self.db.commit()
            raise self._error(409, "E-GB-UNLOCK-EXPIRED", "Yêu cầu đã hết hạn.")
        if request.requester_id == actor.id:
            raise self._error(403, "E-GB-SELF-APPROVE", "Người gửi yêu cầu không được tự phê duyệt.")
        lock = await self.repo.get_course_lock(request.course_id, for_update=True)
        if lock is None:
            raise self._error(409, "E-GB-LOCK-STATE", "Không tìm thấy trạng thái khóa của môn học.")
        request.approver_id = actor.id
        request.decision_reason = payload.decision_reason.strip()
        request.decided_at = now
        request.status = "APPROVED" if payload.decision == "APPROVE" else "REJECTED"
        if payload.decision == "APPROVE":
            lock.is_locked = False
            lock.unlock_expires_at = now + timedelta(hours=24)
            lock.lock_version += 1
        await self._audit(actor_id=actor.id, course_id=request.course_id,
                          action="GRADEBOOK_EMERGENCY_UNLOCKED" if payload.decision == "APPROVE" else "GRADEBOOK_UNLOCK_REJECTED",
                          entity_name="GradebookUnlockRequest", entity_id=request.id,
                          old_values={"status": "PENDING", "is_locked": True},
                          new_values={"status": request.status, "is_locked": lock.is_locked,
                                      "unlock_expires_at": None if lock.unlock_expires_at is None else lock.unlock_expires_at.isoformat()},
                          reason=request.decision_reason)
        await self._outbox("gradebook.emergency_unlocked" if payload.decision == "APPROVE" else "gradebook.unlock_rejected",
                           request.id, {"course_id": str(request.course_id), "request_id": str(request.id),
                                       "expires_at": None if lock.unlock_expires_at is None else lock.unlock_expires_at.isoformat()})
        await self.db.commit()
        return GradebookUnlockRequestResponse.model_validate(request)
