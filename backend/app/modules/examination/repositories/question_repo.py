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

"""Async SQLAlchemy repository restricted strictly to examination.* tables and system.outbox_events."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Sequence
import uuid
from sqlalchemy import delete, func, or_, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.examination.enums import RegradeStatus, SubmissionStatus
from app.modules.examination.models import (
    Question,
    QuestionBank,
    QuestionFolder,
    Quiz,
    QuizAttemptQuestion,
    QuizQuestion,
    QuizRegrade,
    QuizSubmission,
)
from app.modules.system.models import OutboxEvent, User


class QuestionRepositoryMixin:
    db: AsyncSession

    async def create_question_folder(self, folder: QuestionFolder) -> QuestionFolder:
        self.db.add(folder)
        await self.db.flush()
        return folder

    async def get_question_folder_by_id(self, folder_id: uuid.UUID) -> Optional[QuestionFolder]:
        stmt = select(QuestionFolder).where(QuestionFolder.id == folder_id)
        res = await self.db.execute(stmt)
        return res.scalar_one_or_none()

    async def list_question_folders_by_course(self, course_id: uuid.UUID) -> List[QuestionFolder]:
        stmt = (
            select(QuestionFolder)
            .where(QuestionFolder.course_id == course_id)
            .order_by(QuestionFolder.created_at.asc())
        )
        res = await self.db.execute(stmt)
        return list(res.scalars().all())

    async def delete_question_folder(self, folder: QuestionFolder) -> None:
        await self.db.delete(folder)
        await self.db.flush()

    async def list_questions_for_draw_rule(
        self,
        course_id: uuid.UUID,
        folder_id: Optional[uuid.UUID] = None,
        bank_id: Optional[uuid.UUID] = None,
        difficulty: Optional[str] = None,
    ) -> List[Question]:
        stmt = (
            select(Question)
            .join(QuestionBank, QuestionBank.id == Question.bank_id)
            .where(
                QuestionBank.course_id == course_id,
                Question.is_active.is_(True),
            )
        )
        if folder_id is not None:
            stmt = stmt.where(Question.folder_id == folder_id)
        if bank_id is not None:
            stmt = stmt.where(Question.bank_id == bank_id)
        if difficulty is not None:
            stmt = stmt.where(Question.difficulty == difficulty)

        res = await self.db.execute(stmt)
        return list(res.scalars().all())

    # ------------------------------------------------------------------
    # Question Banks
    # ------------------------------------------------------------------
    async def create_question_bank(self, bank: QuestionBank) -> QuestionBank:
        self.db.add(bank)
        await self.db.flush()
        return bank

    async def get_question_bank_by_id(self, bank_id: uuid.UUID) -> Optional[QuestionBank]:
        stmt = select(QuestionBank).where(QuestionBank.id == bank_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_question_banks_by_course(self, course_id: uuid.UUID) -> List[QuestionBank]:
        stmt = (
            select(QuestionBank)
            .where(QuestionBank.course_id == course_id)
            .order_by(QuestionBank.created_at.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def count_active_questions_by_banks(
        self,
        bank_ids: Sequence[uuid.UUID],
    ) -> Dict[uuid.UUID, int]:
        if not bank_ids:
            return {}
        stmt = (
            select(Question.bank_id, func.count(Question.id))
            .where(
                Question.bank_id.in_(bank_ids),
                Question.is_active.is_(True),
            )
            .group_by(Question.bank_id)
        )
        result = await self.db.execute(stmt)
        return {row[0]: int(row[1]) for row in result.all()}

    async def delete_question_bank(self, bank: QuestionBank) -> None:
        await self.db.delete(bank)
        await self.db.flush()

    # ------------------------------------------------------------------
    # Questions (with Snapshot-aware Soft Delete & LO Reference Check)
    # ------------------------------------------------------------------
    async def create_question(self, question: Question) -> Question:
        self.db.add(question)
        await self.db.flush()
        return question

    async def get_question_by_id(
        self,
        question_id: uuid.UUID,
        include_inactive: bool = False,
    ) -> Optional[Question]:
        stmt = select(Question).where(Question.id == question_id)
        if not include_inactive:
            stmt = stmt.where(Question.is_active.is_(True))
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_questions_by_course(
        self,
        course_id: uuid.UUID,
        bank_id: Optional[uuid.UUID] = None,
        lo_id: Optional[uuid.UUID] = None,
        bloom_level: Optional[str] = None,
        search_query: Optional[str] = None,
        include_inactive: bool = False,
    ) -> List[Question]:
        stmt = (
            select(Question)
            .join(QuestionBank, QuestionBank.id == Question.bank_id)
            .where(QuestionBank.course_id == course_id)
        )
        if not include_inactive:
            stmt = stmt.where(Question.is_active.is_(True))
        if bank_id is not None:
            stmt = stmt.where(Question.bank_id == bank_id)
        if lo_id is not None:
            stmt = stmt.where(Question.lo_id == lo_id)
        if bloom_level:
            stmt = stmt.where(Question.bloom_level == bloom_level.upper())
        if search_query:
            q = f"%{search_query.strip()}%"
            stmt = stmt.where(Question.question_text.ilike(q))

        stmt = stmt.order_by(Question.created_at.desc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def list_active_questions_for_matrix(
        self,
        bank_id: uuid.UUID,
        bloom_level: Optional[str] = None,
        lo_id: Optional[uuid.UUID] = None,
    ) -> List[Question]:
        """Fetch active questions matching a quiz matrix cell filter."""
        stmt = select(Question).where(
            Question.bank_id == bank_id,
            Question.is_active.is_(True),
        )
        if bloom_level:
            stmt = stmt.where(Question.bloom_level == bloom_level.upper())
        if lo_id is not None:
            stmt = stmt.where(Question.lo_id == lo_id)
        stmt = stmt.order_by(Question.created_at.asc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def is_question_snapshotted(self, question_id: uuid.UUID) -> bool:
        """Check whether a question has ever been frozen into examination.quiz_questions."""
        stmt = select(func.count(QuizQuestion.id)).where(
            QuizQuestion.question_id == question_id
        )
        result = await self.db.execute(stmt)
        return int(result.scalar() or 0) > 0

    async def soft_delete_question(self, question: Question) -> Question:
        """Mark question inactive while preserving historical snapshot referential integrity."""
        now = datetime.now(timezone.utc)
        question.is_active = False
        question.deleted_at = now
        question.updated_at = now
        await self.db.flush()
        return question

    async def hard_delete_question(self, question: Question) -> None:
        await self.db.delete(question)
        await self.db.flush()

    async def delete_question_respecting_snapshot(self, question: Question) -> bool:
        """
        Soft-delete if the question was ever snapshotted into quiz_questions;
        otherwise perform a physical delete.
        Returns True if soft-deleted, False if physically deleted.
        """
        if await self.is_question_snapshotted(question.id):
            await self.soft_delete_question(question)
            return True
        await self.hard_delete_question(question)
        return False

    async def is_lo_referenced(self, lo_id: uuid.UUID) -> bool:
        """
        Return True if any active question or frozen quiz snapshot references `lo_id` (BR-LO-01).
        """
        q_stmt = select(func.count(Question.id)).where(
            Question.lo_id == lo_id,
            Question.is_active.is_(True),
        )
        if int((await self.db.execute(q_stmt)).scalar() or 0) > 0:
            return True

        qq_stmt = select(func.count(QuizQuestion.id)).where(QuizQuestion.lo_id == lo_id)
        if int((await self.db.execute(qq_stmt)).scalar() or 0) > 0:
            return True

        return False

    # ------------------------------------------------------------------
    # Quizzes

    async def get_question_folder_stats(self, course_id: uuid.UUID) -> List[Dict[str, Any]]:
        """Return breakdown of questions count grouped by folder and difficulty (T2-P-M4-02)."""
        folders_stmt = (
            select(QuestionFolder)
            .where(QuestionFolder.course_id == course_id)
            .order_by(QuestionFolder.created_at.asc(), QuestionFolder.folder_name.asc())
        )
        folders_res = await self.db.execute(folders_stmt)
        folders = list(folders_res.scalars().all())

        counts_stmt = (
            select(
                Question.folder_id,
                Question.difficulty,
                func.count(Question.id),
            )
            .join(QuestionBank, QuestionBank.id == Question.bank_id)
            .where(
                QuestionBank.course_id == course_id,
                Question.is_active.is_(True),
            )
            .group_by(Question.folder_id, Question.difficulty)
        )
        counts_res = await self.db.execute(counts_stmt)

        data_by_folder: Dict[Any, Dict[str, int]] = {}
        for f_id, diff, count in counts_res.all():
            if f_id not in data_by_folder:
                data_by_folder[f_id] = {"EASY": 0, "MEDIUM": 0, "HARD": 0, "total": 0}
            diff_key = (diff or "MEDIUM").upper()
            if diff_key not in data_by_folder[f_id]:
                data_by_folder[f_id][diff_key] = 0
            data_by_folder[f_id][diff_key] += int(count)
            data_by_folder[f_id]["total"] += int(count)

        results: List[Dict[str, Any]] = []
        for f in folders:
            counts = data_by_folder.get(f.id, {"EASY": 0, "MEDIUM": 0, "HARD": 0, "total": 0})
            results.append({
                "folder_id": f.id,
                "name": f.folder_name,
                "EASY": counts.get("EASY", 0),
                "MEDIUM": counts.get("MEDIUM", 0),
                "HARD": counts.get("HARD", 0),
                "total": counts.get("total", 0),
            })

        if None in data_by_folder:
            counts = data_by_folder[None]
            results.append({
                "folder_id": None,
                "name": "Chua phan loai",
                "EASY": counts.get("EASY", 0),
                "MEDIUM": counts.get("MEDIUM", 0),
                "HARD": counts.get("HARD", 0),
                "total": counts.get("total", 0),
            })

        return results
