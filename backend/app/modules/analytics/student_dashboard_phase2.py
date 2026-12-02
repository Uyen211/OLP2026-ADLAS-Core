# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Phase 2 pure computation and detail readers for Student Dashboard (T2-P-M6-01)."""

import uuid
from decimal import Decimal

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

RADAR_AXES: tuple[tuple[str, str], ...] = (
    ("KNOWLEDGE", "Hiểu kiến thức"),
    ("PRACTICE", "Thực hành"),
    ("PROBLEM_SOLVING", "Giải quyết vấn đề"),
    ("VERIFICATION", "Kiểm chứng & giải thích"),
)


class GradeSummaryItem(BaseModel):
    column_id: uuid.UUID
    title: str
    group_name: str
    item_type: str
    item_id: uuid.UUID | None = None
    max_points: float
    is_muted: bool
    score: float | None = None
    graded_at: str | None = None
    has_feedback: bool = False
    has_rubric: bool = False
    has_viva: bool = False
    has_bloom: bool = False
    audio_url: str | None = None


class RadarAxisItem(BaseModel):
    key: str
    label: str
    score: float | None = None
    evidence_count: int = 0
    suggested_material_path: str | None = None


class RadarSummary(BaseModel):
    axes: list[RadarAxisItem]


class BloomGroupItem(BaseModel):
    bloom_level: str
    earned_points: float
    max_points: float
    question_count: int


class GradeDetailResponse(BaseModel):
    column_id: uuid.UUID
    title: str
    score: float | None = None
    max_points: float
    feedback: str | None = None
    audio_url: str | None = None
    rubric_items: list[dict] = []
    viva_qa: list[dict] = []
    bloom_status: str = "NOT_APPLICABLE"  # AVAILABLE | UNAVAILABLE | NOT_APPLICABLE
    bloom_groups: list[BloomGroupItem] = []


def _extract_criteria_entries(rubric_scores: object) -> list[dict]:
    if not rubric_scores:
        return []
    if isinstance(rubric_scores, list):
        return [item for item in rubric_scores if isinstance(item, dict)]
    if isinstance(rubric_scores, dict):
        items: list[dict] = []
        for key in ("criteria", "rubric_criteria", "viva_criteria", "items"):
            val = rubric_scores.get(key)
            if isinstance(val, list):
                items.extend(x for x in val if isinstance(x, dict))
        return items
    return []


def compute_radar_axes(
    published_grades: list[dict],
    criterion_mappings: dict[tuple[str, int], str],
) -> RadarSummary:
    """Compute 4-axis Radar strictly from published rubric/Viva criteria.

    - Muted columns and unmapped criteria are excluded from numerator, denominator, and count.
    - Deduplicates rubric vs Viva evidence by stable evidence key within an activity.
    - Returns None for axes without evidence; 0.0 is valid when published score is 0.
    """
    axis_activity_pcts: dict[str, list[float]] = {key: [] for key, _ in RADAR_AXES}

    for grade in published_grades:
        if grade.get("is_muted"):
            continue
        entries = _extract_criteria_entries(grade.get("rubric_scores"))
        if not entries:
            continue

        seen_evidence: set[str] = set()
        per_axis_earned: dict[str, Decimal] = {}
        per_axis_max: dict[str, Decimal] = {}

        for entry in entries:
            cid = entry.get("criterion_id")
            if not cid:
                continue
            version = int(entry.get("version") or 1)
            axis = criterion_mappings.get((str(cid), version))
            if axis not in axis_activity_pcts:
                continue

            evidence_key = str(entry.get("evidence_id") or f"{cid}:{version}")
            if evidence_key in seen_evidence:
                continue
            seen_evidence.add(evidence_key)

            raw_max = entry.get("max_points")
            raw_score = entry.get("score")
            if raw_max is None or raw_score is None:
                continue
            max_pts = Decimal(str(raw_max))
            score_pts = Decimal(str(raw_score))
            if max_pts <= 0:
                continue

            per_axis_earned[axis] = per_axis_earned.get(axis, Decimal(0)) + score_pts
            per_axis_max[axis] = per_axis_max.get(axis, Decimal(0)) + max_pts

        for axis, max_pts in per_axis_max.items():
            if max_pts > 0:
                pct = float((per_axis_earned[axis] / max_pts) * Decimal(100))
                axis_activity_pcts[axis].append(pct)

    axes: list[RadarAxisItem] = []
    for key, label in RADAR_AXES:
        pcts = axis_activity_pcts[key]
        if not pcts:
            axes.append(RadarAxisItem(key=key, label=label, score=None, evidence_count=0))
        else:
            avg = round(sum(pcts) / len(pcts), 1)
            axes.append(RadarAxisItem(key=key, label=label, score=avg, evidence_count=len(pcts)))
    return RadarSummary(axes=axes)


def compute_bloom_breakdown(
    question_rows: list[dict],
    published_total_score: float | None,
) -> tuple[str, list[BloomGroupItem]]:
    """Aggregate question-level points by frozen bloom_level.

    Returns ('UNAVAILABLE', []) if any question lacks bloom_level/points or
    if manual total adjustment diverges from question sum.
    """
    if not question_rows:
        return "UNAVAILABLE", []

    grouped: dict[str, dict[str, Decimal | int]] = {}
    sum_earned = Decimal(0)

    for row in question_rows:
        bloom = row.get("bloom_level")
        earned = row.get("earned_points")
        max_pts = row.get("max_points")
        if not bloom or earned is None or max_pts is None:
            return "UNAVAILABLE", []
        e_dec = Decimal(str(earned))
        m_dec = Decimal(str(max_pts))
        if m_dec <= 0:
            return "UNAVAILABLE", []
        sum_earned += e_dec
        bucket = grouped.setdefault(
            str(bloom),
            {"earned": Decimal(0), "max": Decimal(0), "count": 0},
        )
        bucket["earned"] = Decimal(bucket["earned"]) + e_dec
        bucket["max"] = Decimal(bucket["max"]) + m_dec
        bucket["count"] = int(bucket["count"]) + 1

    if (
        published_total_score is not None
        and abs(sum_earned - Decimal(str(published_total_score))) > Decimal("0.05")
    ):
        return "UNAVAILABLE", []

    groups = [
        BloomGroupItem(
            bloom_level=level,
            earned_points=float(round(Decimal(data["earned"]), 2)),
            max_points=float(round(Decimal(data["max"]), 2)),
            question_count=int(data["count"]),
        )
        for level, data in grouped.items()
    ]
    return "AVAILABLE", groups


async def load_criterion_mappings(
    db: AsyncSession, criterion_ids: list[str]
) -> dict[tuple[str, int], str]:
    if not criterion_ids:
        return {}
    from sqlalchemy import text

    rows = (
        await db.execute(
            text(
                "SELECT criterion_id::text, rubric_version, UPPER(axis) "
                "FROM analytics.radar_criterion_mappings "
                "WHERE criterion_id::text = ANY(:ids)"
            ),
            {"ids": criterion_ids},
        )
    ).all()
    return {(str(row[0]), int(row[1])): str(row[2]) for row in rows}


async def load_owner_viva_qa(
    db: AsyncSession, submission_id: uuid.UUID | None, student_id: uuid.UUID
) -> list[dict]:
    """Read Viva Q&A strictly for the authenticated owner of that Viva session."""
    if submission_id is None:
        return []
    from app.modules.assessment.models import VivaMemberSession

    session = (
        await db.execute(
            select(VivaMemberSession).where(
                VivaMemberSession.submission_id == submission_id,
                VivaMemberSession.student_id == student_id,
                VivaMemberSession.status == "COMPLETED",
            )
        )
    ).scalar_one_or_none()
    if session is None or not session.questions_answers:
        return []
    qa = session.questions_answers
    questions = qa.get("questions", []) if isinstance(qa, dict) else []
    answers = qa.get("answers", {}) if isinstance(qa, dict) else {}
    result: list[dict] = []
    for idx, q in enumerate(questions, start=1):
        q_text = q.get("question") if isinstance(q, dict) else str(q)
        ans = answers.get(str(idx)) if isinstance(answers, dict) else None
        result.append({"index": idx, "question": q_text, "answer": ans})
    return result
