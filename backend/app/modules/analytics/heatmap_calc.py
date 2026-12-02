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

"""Struggle-rate calculation and diagnostic aggregation for Class Heatmap."""

import json
import logging
from datetime import UTC, datetime
from typing import Optional
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.analytics.heatmap_schemas import CellStatus, HeatmapLODTO, SourceFilter
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import read_heatmap_exam_signals
from app.modules.learning.public_api import read_heatmap_learning_signals

logger = logging.getLogger(__name__)

LOW_COVERAGE_THRESHOLD = 0.20
EXAM_WEIGHT = 1.5
LEARNING_WEIGHT = 1.0
PRIOR_STRENGTH = 3
PRIOR_RATE = 0.20


def compute_struggle_rates(
    exam_students: int, exam_wrong: int, learning_students: int, learning_wrong: int,
) -> tuple[float | None, float | None]:
    sample_count = exam_students + learning_students
    if not sample_count:
        return None, None
    raw = (EXAM_WEIGHT * exam_wrong + LEARNING_WEIGHT * learning_wrong) / (
        EXAM_WEIGHT * exam_students + LEARNING_WEIGHT * learning_students
    )
    adjusted = (raw * sample_count + PRIOR_STRENGTH * PRIOR_RATE) / (
        sample_count + PRIOR_STRENGTH
    )
    return round(raw * 100, 2), round(adjusted * 100, 2)


def classify_cell_status(adjusted_rate: Optional[float]) -> CellStatus:
    """Map the observed struggle percentage to visual status."""
    if adjusted_rate is None:
        return CellStatus.NO_DATA
    if adjusted_rate > 40.0:
        return CellStatus.BLIND_SPOT
    if adjusted_rate >= 20.0:
        return CellStatus.CAUTION
    return CellStatus.MASTERED


def build_teaching_advice(lo_code: str, status: CellStatus, top_questions: list[dict]) -> Optional[str]:
    if status == CellStatus.NO_DATA:
        return None
    if status == CellStatus.MASTERED:
        return f"Đa số sinh viên đã nắm vững {lo_code}. Có thể chuyển sang nội dung nâng cao."
    if top_questions:
        first_q = top_questions[0]["question_text"][:100]
        return (
            f"Sinh viên đang gặp vướng mắc ở {lo_code} (đặc biệt câu: \"{first_q}...\"). "
            "Đề xuất dành 10 phút đầu buổi tới để giải thích lại khái niệm cốt lõi và các đáp án gây nhiễu."
        )
    return (
        f"Phát hiện dấu hiệu bế tắc nhận thức tại {lo_code}. "
        "Đề xuất ôn tập lại khái niệm nền tảng trước khi làm bài đánh giá tiếp theo."
    )


class DiagnosticAggregationService:
    """Aggregates learning + examination signals and persists to analytics.class_diagnostics."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def _safe_read(self, reader, *args):
        try:
            async with self.db.begin_nested():
                return await reader(self.db, *args)
        except SQLAlchemyError:
            logger.exception("Heatmap source unavailable: %s", reader.__name__)
            return None

    async def compute_and_persist(
        self,
        course_id: UUID,
        source_filter: SourceFilter = SourceFilter.ALL,
        persist: bool = True,
    ) -> dict:
        from app.modules.analytics import heatmap_service as hs

        course_service = hs.CoursePublicService(self.db)
        los = await course_service.get_learning_objectives(course_id)
        students = await course_service.list_active_students(course_id)
        total_students = len(students)

        unavailable_sources: list[str] = []
        learn_data = await self._safe_read(hs.read_heatmap_learning_signals, course_id)
        if learn_data is None:
            unavailable_sources.append("learning")
            learn_data = {"cells": {}, "unmapped_lo_count": 0}

        exam_data = await self._safe_read(hs.read_heatmap_exam_signals, course_id)
        if exam_data is None:
            unavailable_sources.append("examination")
            exam_data = {}

        learn_cells: dict[tuple[int, UUID], dict] = learn_data.get("cells", {})
        exam_cells: dict[tuple[int, UUID], dict] = exam_data.get("cells", {})
        unmapped_lo_count = int(learn_data.get("unmapped_lo_count", 0)) + int(
            exam_data.get("unmapped_lo_count", 0)
        )
        weeks = sorted({week for week, _ in learn_cells.keys() | exam_cells.keys()})
        lo_map = {lo.id: lo for lo in los}
        computed_cells: list[dict] = []
        now = datetime.now(UTC)

        for week_no in weeks:
            for lo in los:
                l_stat = learn_cells.get((week_no, lo.id), {})
                e_stat = exam_cells.get((week_no, lo.id), {})
                include_exam = source_filter in (SourceFilter.ALL, SourceFilter.ASSESSMENT)
                include_checkpoints = source_filter != SourceFilter.SOCRATIC
                include_confidence = source_filter != SourceFilter.ASSESSMENT
                exam_students = e_stat.get("student_ids", set()) if include_exam else set()
                exam_wrong = e_stat.get("struggling_student_ids", set()) if include_exam else set()
                learning_students: set[UUID] = set()
                learning_wrong: set[UUID] = set()
                if include_checkpoints:
                    learning_students.update(l_stat.get("checkpoint_student_ids", ()))
                    learning_wrong.update(l_stat.get("checkpoint_struggling_student_ids", ()))
                if include_confidence:
                    learning_students.update(l_stat.get("confidence_student_ids", ()))
                    learning_wrong.update(l_stat.get("confidence_struggling_student_ids", ()))

                raw_rate, adjusted_rate = compute_struggle_rates(
                    len(exam_students), len(exam_wrong), len(learning_students), len(learning_wrong),
                )
                sample_size = max(len(exam_students), len(learning_students))
                coverage_rate = round(min(sample_size / total_students, 1.0), 4) if total_students else 0.0
                is_low_coverage = 0 < sample_size and coverage_rate < LOW_COVERAGE_THRESHOLD
                status = classify_cell_status(adjusted_rate)

                top_questions: list[dict] = []
                if include_exam:
                    top_questions.extend(e_stat.get("top_questions", []))
                if include_checkpoints:
                    top_questions.extend(l_stat.get("top_questions", []))
                top_questions.sort(key=lambda q: q.get("wrong_rate", 0.0), reverse=True)
                top_questions = top_questions[:3]

                source_breakdown = {
                    "exam": {"attempts": e_stat.get("attempts", 0), "wrong": e_stat.get("wrong", 0)},
                    "learning": {
                        "checkpoint_attempts": l_stat.get("checkpoint_count", 0),
                        "checkpoint_wrong": l_stat.get("checkpoint_wrong", 0),
                        "socratic_stuck": int(l_stat.get("socratic_stuck_count", 0)),
                    },
                }

                cell_record = {
                    "week_number": week_no,
                    "lo_id": lo.id,
                    "lo_code": lo.code,
                    "status": status,
                    "adjusted_rate": adjusted_rate,
                    "raw_rate": raw_rate,
                    "sample_size": sample_size,
                    "total_students": total_students,
                    "coverage_rate": coverage_rate,
                    "is_low_coverage": is_low_coverage,
                    "avg_attempts_to_pass": l_stat.get("avg_attempts_to_pass"),
                    "top_misconceptions": top_questions,
                    "difficult_concepts": l_stat.get("concepts", []) if source_filter != SourceFilter.SOCRATIC else [],
                    "teaching_advice": build_teaching_advice(lo.code, status, top_questions),
                    "source_breakdown": source_breakdown,
                    "struggling_student_ids": learning_wrong | exam_wrong,
                }
                computed_cells.append(cell_record)

                if persist and source_filter == SourceFilter.ALL and status != CellStatus.NO_DATA:
                    await self._upsert_diagnostic_row(
                        course_id=course_id,
                        lo_id=lo.id,
                        week_number=week_no,
                        struggle_rate=adjusted_rate or 0.0,
                        raw_struggle_rate=raw_rate or 0.0,
                        sample_size=sample_size,
                        total_students=total_students,
                        coverage_rate=coverage_rate,
                        avg_attempts_to_pass=l_stat.get("avg_attempts_to_pass"),
                        top_misconceptions=top_questions,
                        source_breakdown=source_breakdown,
                        now=now,
                    )

        if persist and source_filter == SourceFilter.ALL:
            await self.db.commit()

        return {
            "weeks": weeks,
            "average_scores": exam_data.get("average_scores", {}),
            "los": [
                HeatmapLODTO(
                    id=lo.id,
                    code=lo.code,
                    description=lo.description,
                    bloom_level=lo.bloom_level.value,
                )
                for lo in los
            ],
            "lo_map": lo_map,
            "cells": computed_cells,
            "students": students,
            "unmapped_lo_count": unmapped_lo_count,
            "updated_at": now,
            "unavailable_sources": unavailable_sources,
        }

    async def _upsert_diagnostic_row(
        self,
        course_id: UUID,
        lo_id: UUID,
        week_number: int,
        struggle_rate: float,
        raw_struggle_rate: float,
        sample_size: int,
        total_students: int,
        coverage_rate: float,
        avg_attempts_to_pass: Optional[float],
        top_misconceptions: list[dict],
        source_breakdown: dict,
        now: datetime,
    ) -> None:
        try:
            async with self.db.begin_nested():
                await self.db.execute(
                    text("""
                        INSERT INTO analytics.class_diagnostics (
                            course_id, lo_id, week_number, struggle_rate,
                            raw_struggle_rate, sample_size, total_students,
                            coverage_rate, avg_attempts_to_pass,
                            top_misconceptions, source_breakdown,
                            recompute_version, updated_at
                        )
                        VALUES (
                            :course_id, :lo_id, :week_number, :struggle_rate,
                            :raw_struggle_rate, :sample_size, :total_students,
                            :coverage_rate, :avg_attempts_to_pass,
                            CAST(:top_misconceptions AS jsonb), CAST(:source_breakdown AS jsonb),
                            1, :updated_at
                        )
                        ON CONFLICT (course_id, lo_id, week_number)
                        DO UPDATE SET
                            struggle_rate = EXCLUDED.struggle_rate,
                            raw_struggle_rate = EXCLUDED.raw_struggle_rate,
                            sample_size = EXCLUDED.sample_size,
                            total_students = EXCLUDED.total_students,
                            coverage_rate = EXCLUDED.coverage_rate,
                            avg_attempts_to_pass = EXCLUDED.avg_attempts_to_pass,
                            top_misconceptions = EXCLUDED.top_misconceptions,
                            source_breakdown = EXCLUDED.source_breakdown,
                            recompute_version = analytics.class_diagnostics.recompute_version + 1,
                            updated_at = EXCLUDED.updated_at
                    """),
                    {
                        "course_id": course_id,
                        "lo_id": lo_id,
                        "week_number": week_number,
                        "struggle_rate": struggle_rate,
                        "raw_struggle_rate": raw_struggle_rate,
                        "sample_size": sample_size,
                        "total_students": total_students,
                        "coverage_rate": coverage_rate,
                        "avg_attempts_to_pass": avg_attempts_to_pass,
                        "top_misconceptions": json.dumps(top_misconceptions),
                        "source_breakdown": json.dumps(source_breakdown),
                        "updated_at": now,
                    },
                )
        except SQLAlchemyError:
            logger.warning("Could not persist analytics.class_diagnostics row", exc_info=True)
            await self.db.rollback()
            raise
