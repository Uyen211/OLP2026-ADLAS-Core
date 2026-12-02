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

"""Read-only assessment signals for TV2 Student Dashboard and 4-axis Radar."""

from typing import Any, Dict, List
import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.assessment.models import Assignment, AssignmentSubmission, VivaTranscript


def _latest_submission_subquery(student_id: uuid.UUID):
    return (
        select(AssignmentSubmission.id)
        .where(AssignmentSubmission.assignment_id == Assignment.id, AssignmentSubmission.user_id == student_id)
        .order_by(AssignmentSubmission.version.desc())
        .limit(1)
        .correlate(Assignment)
        .scalar_subquery()
    )


async def read_dashboard_assignments(db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID):
    latest = _latest_submission_subquery(student_id)
    result = await db.execute(
        select(
            Assignment.id,
            Assignment.title,
            Assignment.available_from,
            Assignment.due_date,
            Assignment.until_date,
            AssignmentSubmission.id,
            func.coalesce(VivaTranscript.status, AssignmentSubmission.status),
        )
        .outerjoin(AssignmentSubmission, AssignmentSubmission.id == latest)
        .outerjoin(VivaTranscript, VivaTranscript.submission_id == AssignmentSubmission.id)
        .where(Assignment.course_id == course_id, Assignment.is_published.is_(True))
    )
    return result.all()


async def read_student_radar_assessment_signals(
    db: AsyncSession, course_id: uuid.UUID, student_id: uuid.UUID
) -> Dict[str, Any]:
    """Read-only AI self-disclosure and Viva completion signals for TV2 Radar fallback."""
    latest = _latest_submission_subquery(student_id)
    result = await db.execute(
        select(
            Assignment.is_viva_required,
            AssignmentSubmission.ai_disclosure,
            VivaTranscript.status,
        )
        .outerjoin(AssignmentSubmission, AssignmentSubmission.id == latest)
        .outerjoin(VivaTranscript, VivaTranscript.submission_id == AssignmentSubmission.id)
        .where(Assignment.course_id == course_id, Assignment.is_published.is_(True))
    )
    self_pcts: List[float] = []
    viva_total = 0
    viva_completed = 0
    for is_viva_required, ai_disclosure, viva_status in result.all():
        if isinstance(ai_disclosure, dict) and ai_disclosure.get("self_contribution_pct") is not None:
            try:
                self_pcts.append(float(ai_disclosure["self_contribution_pct"]))
            except (TypeError, ValueError):
                pass
        if is_viva_required:
            viva_total += 1
            if str(viva_status or "").upper() in {"COMPLETED", "SEALED"}:
                viva_completed += 1
    return {
        "self_contribution_pcts": self_pcts,
        "viva_total": viva_total,
        "viva_completed": viva_completed,
    }
