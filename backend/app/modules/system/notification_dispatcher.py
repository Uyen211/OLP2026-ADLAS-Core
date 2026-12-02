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

"""Idempotent in-app notification projection for transactional outbox events."""

import asyncio
import logging
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal
from app.modules.assessment.models import Assignment, AssignmentMilestone, AssignmentSubmission
from app.modules.course.models import CourseEnrollment
from app.modules.gradebook.models import GradebookColumn
from app.modules.system.models import DeadLetterQueue, OutboxEvent, UserNotification

logger = logging.getLogger(__name__)


def _uuid(value: Any) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value)) if value else None
    except (ValueError, TypeError, AttributeError):
        return None


async def _student_recipients(db: AsyncSession, course_id: uuid.UUID) -> list[uuid.UUID]:
    rows = await db.scalars(select(CourseEnrollment.user_id).where(
        CourseEnrollment.course_id == course_id,
        CourseEnrollment.contextual_role == "STUDENT",
        CourseEnrollment.enrollment_status == "ACTIVE",
    ))
    return list(rows.all())


async def _instructor_recipients(db: AsyncSession, course_id: uuid.UUID) -> list[uuid.UUID]:
    rows = await db.scalars(select(CourseEnrollment.user_id).where(
        CourseEnrollment.course_id == course_id,
        CourseEnrollment.contextual_role.in_(("INSTRUCTOR", "TA")),
        CourseEnrollment.enrollment_status == "ACTIVE",
    ))
    return list(rows.all())


async def _notification_specs(db: AsyncSession, event: OutboxEvent) -> list[dict[str, Any]]:
    """Build a privacy-safe notification from a small, explicit event catalog."""
    payload = event.payload or {}
    kind = event.event_type
    course_id = _uuid(payload.get("course_id"))
    assignment_id = _uuid(payload.get("assignment_id"))
    submission_id = _uuid(payload.get("submission_id"))
    quiz_id = _uuid(payload.get("quiz_id"))
    title = str(payload.get("title") or payload.get("assignment_title") or "")[:160]
    recipient_ids: list[uuid.UUID] = []
    notification_title = ""
    body = ""
    target_type: str | None = None
    target_id: uuid.UUID | None = None
    target_url: str | None = None

    if kind == "assessment.assignment_published" and course_id and assignment_id:
        recipient_ids = await _student_recipients(db, course_id)
        notification_title = "Bài tập mới"
        body = f"{title or 'Một bài tập mới'} đã được đăng."
        target_type, target_id = "ASSIGNMENT", assignment_id
        target_url = f"/courses/{course_id}/assignments/{assignment_id}"
    elif kind == "assessment.assignment_submitted" and course_id and assignment_id:
        recipient_ids = await _instructor_recipients(db, course_id)
        notification_title = "Có bài nộp mới"
        body = f"{title or 'Bài tập'} vừa nhận được bài nộp{(' phiên bản ' + str(payload.get('version'))) if payload.get('version') else ''}."
        target_type, target_id = "ASSIGNMENT", assignment_id
        target_url = f"/courses/{course_id}/assignments/{assignment_id}/speedgrader"
    elif kind == "assessment.group_submission_created" and course_id and assignment_id and submission_id:
        recipient_ids = [_uuid(item) for item in payload.get("recipient_ids", [])]
        recipient_ids = [item for item in recipient_ids if item]
        notification_title = "Bài nộp nhóm mới"
        body = f"Nhóm đã nộp {title or 'bài tập'}; hãy hoàn thành phần vấn đáp cá nhân của bạn."
        target_type, target_id = "SUBMISSION", submission_id
        target_url = f"/courses/{course_id}/assignments/{assignment_id}"
    elif kind in {"assessment.group_join_requested", "assessment.group_join_decided"} and course_id and assignment_id:
        recipient_ids = [_uuid(item) for item in payload.get("recipient_ids", [])]
        recipient_ids = [item for item in recipient_ids if item]
        if kind.endswith("requested"):
            notification_title = "Yêu cầu tham gia nhóm"
            body = f"Có yêu cầu mới cho nhóm {str(payload.get('group_name') or 'của bạn')[:100]} trong {title or 'bài tập nhóm'}."
        else:
            notification_title = "Kết quả yêu cầu tham gia nhóm"
            decision = "được chấp nhận" if payload.get("decision") == "ACCEPTED" else "bị từ chối"
            body = f"Yêu cầu tham gia nhóm {str(payload.get('group_name') or '')[:100]} đã {decision}."
        target_type, target_id = "GROUP", _uuid(payload.get("group_id"))
        target_url = f"/courses/{course_id}/assignments/{assignment_id}/groups"
    elif kind == "assessment.viva_member_completed" and course_id and assignment_id and submission_id:
        recipient_id = _uuid(payload.get("user_id"))
        recipient_ids = [recipient_id] if recipient_id else []
        notification_title = "Đã hoàn tất phần vấn đáp"
        body = "Câu trả lời của bạn đã được lưu và niêm phong."
        target_type, target_id = "SUBMISSION", submission_id
        target_url = f"/courses/{course_id}/assignments/{assignment_id}"
    elif kind == "assessment.viva_member_expired" and course_id and assignment_id and submission_id:
        recipient_id = _uuid(payload.get("user_id"))
        recipient_ids = [recipient_id] if recipient_id else []
        notification_title = "Phiên vấn đáp đã kết thúc"
        body = "Câu trả lời đã lưu được niêm phong. Giảng viên có thể cần xem lại phiên của bạn."
        target_type, target_id = "SUBMISSION", submission_id
        target_url = f"/courses/{course_id}/assignments/{assignment_id}"
    elif kind == "gradebook.column.posted" and course_id:
        if payload.get("notify_students") is True:
            recipient_ids = await _student_recipients(db, course_id)
        column_id = _uuid(payload.get("column_id")) or event.aggregate_id
        column = await db.get(GradebookColumn, column_id)
        notification_title = "Điểm đã được công bố"
        body = f"{column.title if column else 'Một cột điểm'} đã được công bố."
        target_type, target_id = "GRADEBOOK_COLUMN", column_id
        target_url = f"/courses/{course_id}/my-grades"
    elif kind == "gradebook.grade.updated" and course_id:
        recipient_id = _uuid(payload.get("user_id"))
        column_id = _uuid(payload.get("column_id"))
        column = await db.get(GradebookColumn, column_id) if column_id else None
        # Never disclose a muted/unpublished score through a notification.
        if recipient_id and column and not column.is_muted:
            recipient_ids = [recipient_id]
            notification_title = "Điểm của bạn đã được cập nhật"
            body = f"{column.title} đã được giảng viên cập nhật. Mở bảng điểm để xem chi tiết."
            target_type, target_id = "GRADEBOOK_COLUMN", column.id
            target_url = f"/courses/{course_id}/my-grades"
    elif kind in {"examination.grade_published", "examination.grade_revised", "examination.quiz_review_finalized"} and course_id:
        recipient_id = _uuid(payload.get("user_id"))
        recipient_ids = [recipient_id] if recipient_id else []
        notification_title = "Kết quả bài kiểm tra đã sẵn sàng" if kind == "examination.grade_published" else "Kết quả bài kiểm tra đã được cập nhật"
        body = "Mở phần kết quả để xem điểm và phản hồi được phép công bố."
        target_type, target_id = "QUIZ", quiz_id
        if quiz_id and submission_id:
            target_url = f"/courses/{course_id}/exams/{quiz_id}/result?submissionId={submission_id}"
    else:
        # Cross-module catalog for events whose producers are added in the
        # attendance/exam/admin phases. Recipient IDs must be resolved by the
        # producer from an authorized course roster, never from client input.
        catalog = {
            "assessment.assignment_due_soon": ("Sắp đến hạn nộp", "assignment", "ASSIGNMENT"),
            "assessment.assignment_overdue": ("Bài tập đã quá hạn", "assignment", "ASSIGNMENT"),
            "assessment.assignment_updated": ("Bài tập đã thay đổi", "assignment", "ASSIGNMENT"),
            "assessment.milestone_published": ("Mốc bài tập mới", "assignment", "ASSIGNMENT"),
            "assessment.ai_proposal_review_required": ("Đề xuất AI cần giảng viên xem", "instructor", "SUBMISSION"),
            "attendance.record_updated": ("Điểm danh đã được cập nhật", "student", "ATTENDANCE"),
            "attendance.exception": ("Có trường hợp điểm danh cần xử lý", "instructor", "ATTENDANCE"),
            "examination.scheduled": ("Lịch kiểm tra mới", "student", "QUIZ"),
            "examination.updated": ("Lịch kiểm tra đã thay đổi", "student", "QUIZ"),
            "examination.attempt.flagged": ("Bài kiểm tra cần được xem xét", "instructor", "QUIZ_ATTEMPT"),
            "examination.attempt.stopped": ("Phiên kiểm tra đã được dừng", "student", "QUIZ_ATTEMPT"),
            "gradebook.appeal_decided": ("Phúc khảo đã có kết quả", "student", "GRADEBOOK"),
            "system.task.failed": ("Tác vụ hệ thống gặp lỗi", "admin", "SYSTEM_TASK"),
        }
        item = catalog.get(kind)
        if item is None:
            # Unknown event types are acknowledged without copying arbitrary
            # payloads into learner-visible messages.
            return []
        notification_title, audience, target_type = item
        recipient_ids = [_uuid(value) for value in payload.get("recipient_ids", [])]
        recipient_ids = [value for value in recipient_ids if value]
        display = title or str(payload.get("name") or "")[:160]
        body_templates = {
            "assessment.assignment_due_soon": f"{display or 'Bài tập'} sắp đến hạn{(' lúc ' + str(payload.get('due_at'))[:16]) if payload.get('due_at') else ''}. Mở bài tập để xem trạng thái nộp.",
            "assessment.assignment_overdue": f"{display or 'Bài tập'} đã qua hạn chính thức{(' từ ' + str(payload.get('due_at'))[:16]) if payload.get('due_at') else ''} và còn trong thời gian nhận bài trễ.",
            "assessment.assignment_updated": f"{display or 'Bài tập'} đã được giảng viên cập nhật lịch hoặc hướng dẫn.",
            "assessment.milestone_published": f"{display or 'Bài tập'} có mốc mới cần theo dõi.",
            "assessment.ai_proposal_review_required": "Có đề xuất AI cần giảng viên xem xét; điểm chưa thay đổi cho đến khi được duyệt.",
            "attendance.record_updated": "Bản ghi điểm danh của bạn đã thay đổi. Mở lịch sử để xem thông tin.",
            "attendance.exception": "Một trường hợp điểm danh trong môn học cần giảng viên kiểm tra.",
            "examination.scheduled": f"{display or 'Bài kiểm tra'} đã có lịch.",
            "examination.updated": f"Lịch của {display or 'bài kiểm tra'} đã thay đổi.",
            "examination.attempt.flagged": "Có một lượt làm bài được đánh dấu để giảng viên xem xét.",
            "examination.attempt.stopped": "Lượt làm bài của bạn đã được giảng viên dừng và trạng thái đã lưu.",
            "gradebook.appeal_decided": "Giảng viên đã phản hồi phúc khảo. Mở bảng điểm để xem quyết định.",
            "system.task.failed": "Một tác vụ nền đã thất bại; mở bảng quản trị để xem trạng thái.",
        }
        body = body_templates[kind]
        if audience == "student" and not recipient_ids and course_id:
            recipient_ids = await _student_recipients(db, course_id)
        if audience == "instructor" and not recipient_ids and course_id:
            recipient_ids = await _instructor_recipients(db, course_id)
        if audience == "admin" and not recipient_ids:
            from app.modules.system.models import User
            admins = await db.scalars(select(User.id).where(User.system_role.in_(("ADMIN", "SUPER_ADMIN")), User.is_active.is_(True)))
            recipient_ids = list(admins.all())
        target_id = _uuid(payload.get("target_id")) or assignment_id or quiz_id
        candidate_url = payload.get("target_url")
        if isinstance(candidate_url, str) and candidate_url.startswith("/") and not candidate_url.startswith("//"):
            target_url = candidate_url[:500]
        elif course_id and assignment_id:
            target_url = f"/courses/{course_id}/assignments/{assignment_id}"
        elif course_id and quiz_id:
            target_url = f"/courses/{course_id}/exams"
        elif course_id and target_type == "GRADEBOOK":
            target_url = f"/courses/{course_id}/my-grades"
    specs = []
    for recipient_id in dict.fromkeys(recipient_ids):
        specs.append({
            "recipient_id": recipient_id, "course_id": course_id,
            "event_type": kind, "title": notification_title, "body": body,
            "target_type": target_type, "target_id": target_id,
            "target_url": target_url,
            "dedupe_key": str(payload.get("notification_dedupe_key") or f"outbox:{event.id}:{recipient_id}"),
            "source_event_id": event.id,
            "payload": {"event_id": str(event.id)},
        })
    return specs


async def enqueue_deadline_notifications(
    db: AsyncSession, *, now: datetime | None = None, lookahead: timedelta = timedelta(hours=24),
    course_ids: set[uuid.UUID] | None = None,
) -> int:
    """Queue one reminder per learner and deadline, respecting group/milestone history."""
    lock_acquired = await db.scalar(select(func.pg_try_advisory_xact_lock(
        func.hashtextextended("notification-deadline-scanner", 0)
    )))
    if not lock_acquired:
        return 0
    current = now or datetime.now(timezone.utc)
    horizon = current + lookahead
    assignment_query = select(Assignment).where(
        Assignment.is_published.is_(True),
        or_(Assignment.until_date.is_(None), Assignment.until_date >= current),
    )
    if course_ids is not None:
        if not course_ids:
            return 0
        assignment_query = assignment_query.where(Assignment.course_id.in_(course_ids))
    assignments = (await db.scalars(assignment_query)).all()
    if not assignments:
        return 0
    assignment_ids = [item.id for item in assignments]
    milestones = (await db.scalars(select(AssignmentMilestone).where(
        AssignmentMilestone.assignment_id.in_(assignment_ids),
        AssignmentMilestone.due_date <= horizon,
        or_(AssignmentMilestone.until_date.is_(None), AssignmentMilestone.until_date >= current),
    ).order_by(AssignmentMilestone.sort_order))).all()
    milestone_map: dict[uuid.UUID, list[AssignmentMilestone]] = {}
    for milestone in milestones:
        milestone_map.setdefault(milestone.assignment_id, []).append(milestone)
    submissions = (await db.scalars(select(AssignmentSubmission).where(
        AssignmentSubmission.assignment_id.in_(assignment_ids),
    ))).all()
    submission_map: dict[uuid.UUID, list[AssignmentSubmission]] = {}
    for submission in submissions:
        submission_map.setdefault(submission.assignment_id, []).append(submission)

    created = 0
    for assignment in assignments:
        targets: list[tuple[uuid.UUID | None, str, datetime, str | None]] = []
        if milestone_map.get(assignment.id):
            for milestone in milestone_map[assignment.id]:
                if milestone.due_date <= horizon:
                    targets.append((milestone.id, milestone.title, milestone.due_date,
                                    milestone.until_date.isoformat() if milestone.until_date else None))
        elif assignment.due_date <= horizon:
            targets.append((None, assignment.title, assignment.due_date,
                            assignment.until_date.isoformat() if assignment.until_date else None))
        if not targets:
            continue
        rows = await db.scalars(select(CourseEnrollment.user_id).where(
            CourseEnrollment.course_id == assignment.course_id,
            CourseEnrollment.contextual_role == "STUDENT",
            CourseEnrollment.enrollment_status == "ACTIVE",
        ))
        students = list(rows.all())
        related = submission_map.get(assignment.id, [])
        for milestone_id, target_title, due_at, until_at in targets:
            event_type = "assessment.assignment_due_soon" if due_at > current else "assessment.assignment_overdue"
            target_id = milestone_id or assignment.id
            target_kind = "milestone" if milestone_id else "assignment"
            for student_id in students:
                sid = str(student_id)
                submitted = any(
                    item.milestone_id == milestone_id
                    and (item.user_id == student_id or any(
                        isinstance(member, dict) and str(member.get("student_id")) == sid
                        for member in (item.group_beneficiary_snapshot or [])
                    ))
                    for item in related
                )
                if submitted:
                    continue
                due_key = due_at.astimezone(timezone.utc).isoformat()
                semantic_key = f"deadline:{target_kind}:{target_id}:{sid}:{due_key}:{event_type}"
                exists = await db.scalar(select(OutboxEvent.id).where(OutboxEvent.dedupe_key == semantic_key))
                if exists:
                    continue
                db.add(OutboxEvent(
                    event_type=event_type,
                    aggregate_type="AssignmentMilestone" if milestone_id else "Assignment",
                    aggregate_id=target_id, dedupe_key=semantic_key,
                    payload={
                        "course_id": str(assignment.course_id), "assignment_id": str(assignment.id),
                        "target_id": str(target_id), "title": target_title, "due_at": due_key,
                        "until_at": until_at, "recipient_ids": [sid],
                        "notification_dedupe_key": semantic_key,
                        "target_url": f"/courses/{assignment.course_id}/assignments/{assignment.id}",
                    }, status="PENDING",
                ))
                created += 1
    return created


async def dispatch_pending_notifications(db: AsyncSession, *, limit: int = 50) -> int:
    """Project pending outbox events; row locks and recipient keys make retries safe."""
    rows = (await db.scalars(
        select(OutboxEvent).where(
            OutboxEvent.status == "PENDING",
            or_(OutboxEvent.next_retry_at.is_(None), OutboxEvent.next_retry_at <= func.now()),
        )
        .order_by(OutboxEvent.created_at, OutboxEvent.id)
        .limit(limit).with_for_update(skip_locked=True)
    )).all()
    processed = 0
    for event in rows:
        try:
            async with db.begin_nested():
                for spec in await _notification_specs(db, event):
                    exists = await db.scalar(select(UserNotification.id).where(
                        UserNotification.recipient_id == spec["recipient_id"],
                        UserNotification.dedupe_key == spec["dedupe_key"],
                    ))
                    if exists is None:
                        db.add(UserNotification(**spec))
                event.status = "COMPLETED"
                event.processed_at = datetime.now(timezone.utc)
                event.last_error = None
                event.next_retry_at = None
            processed += 1
        except Exception as exc:  # keep the domain transaction independent of delivery
            event.retry_count = int(event.retry_count or 0) + 1
            event.last_error = str(exc)[:1000]
            if event.retry_count >= 5:
                db.add(DeadLetterQueue(
                    outbox_event_id=event.id, event_type=event.event_type,
                    payload=event.payload or {}, error_message=str(exc)[:1000],
                    retry_attempts=event.retry_count, status="DEAD_LETTER",
                ))
                event.status = "FAILED"
                event.next_retry_at = None
            else:
                event.next_retry_at = datetime.now(timezone.utc) + timedelta(seconds=15 * 2 ** (event.retry_count - 1))
                event.status = "PENDING"
            logger.exception("Notification outbox event %s failed", event.id)
    await db.commit()
    return processed


async def notification_worker_loop() -> None:
    """Poll the database outbox; safe for multiple API workers via SKIP LOCKED."""
    last_deadline_scan = 0.0
    while True:
        try:
            async with AsyncSessionLocal() as db:
                if time.monotonic() - last_deadline_scan >= 300:
                    await enqueue_deadline_notifications(db)
                    last_deadline_scan = time.monotonic()
                await dispatch_pending_notifications(db)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Notification worker poll failed")
        await asyncio.sleep(2)
