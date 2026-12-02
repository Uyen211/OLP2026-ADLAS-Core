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

"""TV3 seed helpers: rubric_scores, peer_reviews, question_lo links & graded attempt details."""

from datetime import datetime
from decimal import Decimal
import uuid
from sqlalchemy import text
from app.modules.assessment.models.group_models import PeerReview
from app.modules.examination.models import QuizAttemptQuestion


def build_rubric_scores_payload(criteria_list, target_score: Decimal) -> list[dict]:
    """Distribute `target_score` (0..10) proportionally across rubric criteria."""
    ratio = min(Decimal("1.0"), max(Decimal("0.0"), target_score / Decimal("10.0")))
    rows = []
    running = Decimal("0.0")
    for idx, crit in enumerate(criteria_list):
        cmax = Decimal(str(crit.max_points))
        if idx == len(criteria_list) - 1:
            pts = max(Decimal("0.0"), min(cmax, (target_score - running).quantize(Decimal("0.1"))))
        else:
            pts = (cmax * ratio).quantize(Decimal("0.1"))
            running += pts
        rows.append({
            "criterion_id": str(crit.id),
            "competency_code": crit.competency_code,
            "title": crit.title,
            "max_points": float(cmax),
            "score": float(pts),
            "comment": f"Đạt mức tốt ở tiêu chí {crit.competency_code}.",
        })
    return rows


async def seed_peer_reviews(
    db, *, assignment_id: uuid.UUID, groups_with_members: list[tuple], criteria_list, now: datetime
) -> None:
    """Create reciprocal peer review entries within each finalized group."""
    for grp, members, grp_score in groups_with_members:
        if len(members) < 2:
            continue
        for i, reviewer in enumerate(members):
            reviewee = members[(i + 1) % len(members)]
            crit_map = {str(c.id): float(c.max_points) for c in criteria_list}
            db.add(
                PeerReview(
                    assignment_id=assignment_id,
                    reviewer_id=reviewer.id,
                    reviewee_id=reviewee.id,
                    criteria_scores_json=crit_map,
                    total_score=grp_score,
                    comment=f"Thành viên {reviewee.full_name} phối hợp tích cực và hoàn thành đúng hạn trong {grp.group_name}.",
                    submitted_at=now,
                )
            )


async def link_question_learning_objectives(db, bank_qs: list, los: list) -> dict[uuid.UUID, uuid.UUID]:
    """Attach each question in the bank to an LO in examination.question_learning_objectives."""
    mapping: dict[uuid.UUID, uuid.UUID] = {}
    for idx, q_obj in enumerate(bank_qs):
        lo = los[idx % len(los)]
        mapping[q_obj.id] = lo.id
        await db.execute(
            text(
                """
                INSERT INTO examination.question_learning_objectives (question_id, lo_id)
                VALUES (:qid, :loid)
                ON CONFLICT DO NOTHING
                """
            ),
            {"qid": q_obj.id, "loid": lo.id},
        )
    return mapping


def populate_quiz_attempt_details(
    db,
    *,
    submission_id: uuid.UUID,
    q_snaps: list,
    q_to_lo: dict[uuid.UUID, uuid.UUID],
    target_score: Decimal,
) -> dict:
    """Create QuizAttemptQuestion rows with lo_id/bloom_level and return student_answers map."""
    answers: dict[str, object] = {}
    correct_needed = max(0, min(len(q_snaps), round(float(target_score) / 2.0)))
    for idx, qq in enumerate(q_snaps):
        is_right = idx < correct_needed
        opts = qq.options_snapshot or []
        correct_keys = [o["key"] for o in opts if o.get("is_correct")]
        wrong_keys = [o["key"] for o in opts if not o.get("is_correct")]
        if qq.question_type == "MULTI_SELECT":
            selected = correct_keys if is_right else (wrong_keys[:1] or ["D"])
        else:
            selected = (correct_keys[0] if correct_keys else "A") if is_right else (wrong_keys[0] if wrong_keys else "B")
        answers[str(qq.id)] = selected
        db.add(
            QuizAttemptQuestion(
                submission_id=submission_id,
                quiz_question_id=qq.id,
                question_id=qq.question_id,
                lo_id=q_to_lo.get(qq.question_id),
                question_order=qq.question_order,
                question_type=qq.question_type,
                question_text=qq.question_text_snapshot,
                options_snapshot=qq.options_snapshot,
                default_points=qq.default_points,
                bloom_level=getattr(qq, "bloom_level", None),
            )
        )
    return answers
