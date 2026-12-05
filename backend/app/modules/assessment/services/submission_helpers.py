# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Pure helpers for submission late duration, Viva status aggregation, and grade extraction."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

VIVA_SEALED_STATUSES = {"COMPLETED", "TIMEOUT", "EXPIRED"}


async def load_gradebook_scores_map(
    db: AsyncSession, course_id: uuid.UUID, item_ids: List[uuid.UUID],
) -> Dict[Tuple[uuid.UUID, uuid.UUID], float]:
    """Load official/override scores from gradebook.grades as fallback when _teacher_grade is absent."""
    if not item_ids:
        return {}
    from app.modules.gradebook.models import Grade, GradebookColumn
    rows = (await db.execute(
        select(GradebookColumn.item_id, Grade.user_id, Grade.official_score)
        .join(Grade, Grade.column_id == GradebookColumn.id)
        .where(
            GradebookColumn.course_id == course_id,
            GradebookColumn.item_type == "ASSIGNMENT",
            GradebookColumn.item_id.in_(item_ids),
            GradebookColumn.is_active.is_(True),
        )
    )).all()
    out: Dict[Tuple[uuid.UUID, uuid.UUID], float] = {}
    for item_id, uid, off in rows:
        if off is not None and item_id is not None:
            out[(item_id, uid)] = float(off)
    return out


def _ensure_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def format_late_duration(seconds: float) -> str:
    """Format late elapsed seconds into concise Vietnamese duration text."""
    total_secs = max(0, int(seconds))
    if total_secs < 60:
        return "dưới 1 phút"
    total_mins = total_secs // 60
    days, rem_mins = divmod(total_mins, 1440)
    hours, mins = divmod(rem_mins, 60)
    if days > 0:
        return f"{days} ngày {hours} giờ" if hours > 0 else f"{days} ngày"
    if hours > 0:
        return f"{hours} giờ {mins} phút" if mins > 0 else f"{hours} giờ"
    return f"{mins} phút"


def compute_late_metrics(
    actual_dt: Optional[datetime], due_dt: Optional[datetime],
) -> Tuple[bool, int, Optional[str]]:
    """Return (is_late, late_seconds, late_duration_text) comparing actual_dt against due_dt."""
    if actual_dt is None or due_dt is None:
        return False, 0, None
    actual_utc = _ensure_utc(actual_dt)
    due_utc = _ensure_utc(due_dt)
    if actual_utc <= due_utc:
        return False, 0, None
    secs = int((actual_utc - due_utc).total_seconds())
    return True, secs, format_late_duration(secs)


def resolve_teacher_grade_for_user(
    ai_disclosure_data: Optional[Dict[str, Any]],
    user_id: Optional[uuid.UUID] = None,
) -> Tuple[Optional[float], Optional[str], Optional[str]]:
    """Extract (score, feedback, graded_at) from _teacher_grade, preferring per-member score."""
    grade_info = (ai_disclosure_data or {}).get("_teacher_grade") or {}
    if not isinstance(grade_info, dict):
        return None, None, None
    score = grade_info.get("score")
    if user_id is not None:
        member_scores = grade_info.get("member_scores")
        if isinstance(member_scores, dict) and str(user_id) in member_scores:
            score = member_scores[str(user_id)]
    return (
        float(score) if score is not None else None,
        grade_info.get("feedback"),
        grade_info.get("graded_at"),
    )


def resolve_group_viva_status(group_viva_members: List[Dict[str, Any]]) -> Optional[str]:
    """Aggregate per-member Viva statuses without blocking when members finished via EXPIRED."""
    if not group_viva_members:
        return None
    statuses = [str(m.get("status") or "") for m in group_viva_members]
    if all(s in VIVA_SEALED_STATUSES for s in statuses):
        if all(s == "COMPLETED" for s in statuses):
            return "COMPLETED"
        return "EXPIRED" if "EXPIRED" in statuses else "TIMEOUT"
    if any(s == "IN_PROGRESS" for s in statuses):
        return "IN_PROGRESS"
    return statuses[0] or None


def build_review_summary_dict(sub: Any, assignment: Any, mv_list: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Assemble SubmissionReviewSummaryItem fields for a single submission."""
    transcript = sub.viva_transcript
    qa_data = (transcript.questions_answers or {}) if transcript else {}
    digest_text = str(qa_data.get("ai_digest_summary") or "").strip()
    student = sub.user
    grade_info = (sub.ai_disclosure_data or {}).get("_teacher_grade") or {}
    eff_due = sub.milestone.due_date if sub.milestone else assignment.due_date
    is_late_flag, late_secs, late_text = compute_late_metrics(sub.submitted_at, eff_due)
    viva_status = transcript.status if transcript else resolve_group_viva_status(mv_list)
    viva_ts = transcript.completed_at if transcript else None
    if viva_ts is None and mv_list:
        sealed = [datetime.fromisoformat(m["sealed_at"]) for m in mv_list if m.get("sealed_at")]
        viva_ts = max(sealed) if sealed else None
    v_late, v_secs, v_text = compute_late_metrics(viva_ts, eff_due)
    return {
        "id": sub.id, "assignment_id": sub.assignment_id, "user_id": sub.user_id,
        "milestone_id": sub.milestone_id, "group_id": sub.group_id,
        "group_name": sub.group.group_name if getattr(sub, "group", None) else None,
        "student_name": student.full_name if student else "Sinh viên",
        "student_email": student.email if student else "",
        "version": sub.version, "project_title": sub.project_title,
        "file_url": sub.file_url, "git_repo_url": sub.git_repo_url,
        "self_contribution_pct": sub.self_contribution_pct,
        "submitted_at": sub.submitted_at,
        "is_late": bool(sub.is_late or is_late_flag),
        "late_penalty_applied": 0.0,
        "late_seconds": late_secs, "late_duration_text": late_text,
        "viva_is_late": v_late, "viva_late_seconds": v_secs, "viva_late_duration_text": v_text,
        "status": sub.status,
        "is_viva_required": bool(assignment.is_viva_required or (sub.milestone and sub.milestone.is_viva_required)),
        "viva_status": viva_status,
        "has_ai_digest": bool(digest_text),
        "violation_count": len(transcript.violation_logs or []) if transcript else 0,
        "teacher_score": grade_info.get("score"),
        "teacher_feedback": grade_info.get("feedback"),
        "member_scores": {str(k): float(v) for k, v in (grade_info.get("member_scores") or {}).items()},
        "group_beneficiary_snapshot": list(sub.group_beneficiary_snapshot or []),
        "graded_at": grade_info.get("graded_at"),
    }
