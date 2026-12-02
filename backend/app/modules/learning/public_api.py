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


async def read_heatmap_learning_signals(db: AsyncSession, course_id: UUID) -> dict:
    """Return anonymized per-(week_number, lo_id) checkpoint & Socratic struggle metrics."""
    checkpoint_rows = (
        await db.execute(
            text("""
                SELECT
                    m.order_index AS week_number,
                    COALESCE(cp.lo_id, mat.lo_id) AS lo_id,
                    cp.id AS checkpoint_id,
                    cp.question_text,
                    cp.expected_concept,
                    cp.correct_option,
                    sca.user_id,
                    sca.is_correct,
                    sca.attempt_count,
                    sca.selected_option
                FROM learning.modules m
                JOIN learning.learning_materials mat
                  ON mat.module_id = m.id AND mat.is_published
                JOIN learning.material_checkpoints cp
                  ON cp.material_id = mat.id
                LEFT JOIN learning.student_checkpoint_attempts sca
                  ON sca.checkpoint_id = cp.id
                WHERE m.course_id = :course_id AND m.is_published
                  AND cp.question_type = 'MULTIPLE_CHOICE'
            """),
            {"course_id": course_id},
        )
    ).mappings().all()

    socratic_rows = (
        await db.execute(
            text("""
                SELECT
                    m.order_index AS week_number,
                    COALESCE(ex.lo_id, mat.lo_id) AS lo_id,
                    ss.id AS session_id,
                    ss.user_id,
                    ss.confidence_level
                FROM learning.modules m
                JOIN learning.learning_materials mat
                  ON mat.module_id = m.id AND mat.is_published
                JOIN learning.socratic_sessions ss
                  ON ss.material_id = mat.id
                LEFT JOIN learning.socratic_exercises ex
                  ON ex.id = ss.exercise_id
                WHERE m.course_id = :course_id AND m.is_published
                  AND ss.user_id IS NOT NULL
            """),
            {"course_id": course_id},
        )
    ).mappings().all()

    unmapped_lo_count = 0
    unmapped_cp_ids: set[UUID] = set()
    cells: dict[tuple[int, UUID], dict] = {}
    question_stats: dict[tuple[int, UUID, UUID], dict] = {}

    def _ensure_cell(week_no: int, lo_uuid: UUID) -> dict:
        key = (week_no, lo_uuid)
        if key not in cells:
            cells[key] = {
                "cp_students": set(),
                "checkpoint_count": 0,
                "checkpoint_wrong": 0,
                "confidence_count": 0,
                "confidence_wrong": 0,
                "cp_first_wrong_students": set(),
                "cp_attempts": [],
                "concepts": set(),
                "soc_students": set(),
                "soc_stuck_students": set(),
            }
        return cells[key]

    for row in checkpoint_rows:
        lo_id = row["lo_id"]
        if lo_id is None:
            if row["checkpoint_id"] not in unmapped_cp_ids:
                unmapped_cp_ids.add(row["checkpoint_id"])
                unmapped_lo_count += 1
            continue
        if row["user_id"] is None:
            continue
        week_no = int(row["week_number"] or 1)
        cell = _ensure_cell(week_no, lo_id)
        uid = row["user_id"]
        cell["cp_students"].add(uid)
        attempt_count = int(row["attempt_count"] or 1)
        is_correct = bool(row["is_correct"])
        first_wrong = (not is_correct) or (attempt_count > 1)
        cell["checkpoint_count"] += 1
        cell["checkpoint_wrong"] += int(first_wrong)
        if first_wrong:
            cell["cp_first_wrong_students"].add(uid)
            if row["expected_concept"]:
                cell["concepts"].add(row["expected_concept"])
        if is_correct:
            cell["cp_attempts"].append(attempt_count)

        q_key = (week_no, lo_id, row["checkpoint_id"])
        if q_key not in question_stats:
            question_stats[q_key] = {
                "question_text": row["question_text"],
                "source": "CHECKPOINT",
                "total_attempts": 0,
                "wrong_attempts": 0,
                "option_counts": {},
                "correct_option": row["correct_option"],
            }
        q_stat = question_stats[q_key]
        q_stat["total_attempts"] += 1
        if first_wrong:
            q_stat["wrong_attempts"] += 1
        sel = row["selected_option"]
        if sel:
            q_stat["option_counts"][sel] = q_stat["option_counts"].get(sel, 0) + 1

    for row in socratic_rows:
        lo_id = row["lo_id"]
        if lo_id is None:
            unmapped_lo_count += 1
            continue
        if row["confidence_level"] is None:
            continue
        week_no = int(row["week_number"] or 1)
        cell = _ensure_cell(week_no, lo_id)
        uid = row["user_id"]
        cell["soc_students"].add(uid)
        is_stuck = row["confidence_level"] == "GUESSING"
        cell["confidence_count"] += 1
        cell["confidence_wrong"] += int(is_stuck)
        if is_stuck:
            cell["soc_stuck_students"].add(uid)

    formatted_cells: dict[tuple[int, UUID], dict] = {}
    for key, data in cells.items():
        all_students = data["cp_students"] | data["soc_students"]
        wrong_students = data["cp_first_wrong_students"] | data["soc_stuck_students"]
        avg_attempts = (
            round(sum(data["cp_attempts"]) / len(data["cp_attempts"]), 2)
            if data["cp_attempts"]
            else None
        )
        # Top 3 missed checkpoint questions for this cell (anonymized, no PII)
        cell_questions = [
            question for (week, lo_id, _), question in question_stats.items()
            if (week, lo_id) == key and question["wrong_attempts"] > 0
        ]
        cell_questions.sort(key=lambda item: item["wrong_attempts"] / max(item["total_attempts"], 1), reverse=True)
        top_questions = []
        for q in cell_questions[:3]:
            total = max(q["total_attempts"], 1)
            distractors = {
                opt: round(cnt / total * 100, 1)
                for opt, cnt in q["option_counts"].items()
                if opt != q["correct_option"]
            }
            top_questions.append({
                "question_text": q["question_text"],
                "source": q["source"],
                "wrong_rate": round(q["wrong_attempts"] / total * 100, 1),
                "distractor_rates": distractors,
            })

        formatted_cells[key] = {
            "concepts": sorted(data["concepts"]),
            "checkpoint_count": data["checkpoint_count"],
            "checkpoint_wrong": data["checkpoint_wrong"],
            "confidence_count": data["confidence_count"],
            "confidence_wrong": data["confidence_wrong"],
            "checkpoint_student_ids": data["cp_students"],
            "confidence_student_ids": data["soc_students"],
            "checkpoint_struggling_student_ids": data["cp_first_wrong_students"],
            "confidence_struggling_student_ids": data["soc_stuck_students"],
            "distinct_students": len(all_students),
            "struggling_students": len(wrong_students),
            "student_ids": all_students,
            "struggling_student_ids": wrong_students,
            "avg_attempts_to_pass": avg_attempts,
            "socratic_stuck_count": len(data["soc_stuck_students"]),
            "socratic_total_count": len(data["soc_students"]),
            "top_questions": top_questions,
        }

    return {"cells": formatted_cells, "unmapped_lo_count": unmapped_lo_count}


async def read_course_student_progress_summary(db: AsyncSession, course_id: UUID) -> dict[UUID, float]:
    """Return completion percentage (0..100) of mandatory published materials per student."""
    total_row = (
        await db.execute(
            text("""
                SELECT COUNT(mat.id) AS total_mandatory
                FROM learning.modules m
                JOIN learning.learning_materials mat
                  ON mat.module_id = m.id AND mat.is_published AND mat.is_mandatory
                WHERE m.course_id = :course_id AND m.is_published
            """),
            {"course_id": course_id},
        )
    ).mappings().first()
    total_mandatory = int((total_row or {}).get("total_mandatory") or 0)
    if total_mandatory == 0:
        return {}

    rows = (
        await db.execute(
            text("""
                SELECT p.user_id, COUNT(DISTINCT mat.id) AS completed_count
                FROM learning.modules m
                JOIN learning.learning_materials mat
                  ON mat.module_id = m.id AND mat.is_published AND mat.is_mandatory
                JOIN learning.student_material_progress p
                  ON p.material_id = mat.id AND p.is_completed = TRUE
                WHERE m.course_id = :course_id AND m.is_published
                GROUP BY p.user_id
            """),
            {"course_id": course_id},
        )
    ).mappings().all()

    return {
        row["user_id"]: round(int(row["completed_count"]) / total_mandatory * 100.0, 1)
        for row in rows
    }
