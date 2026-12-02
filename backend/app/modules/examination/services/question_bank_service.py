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

from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import BloomLevel, ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import QuestionType
from app.modules.examination.exceptions import (
    ExaminationForbiddenException, ExaminationNotFoundException, ExaminationValidationException,
)
from app.modules.examination.models import Question, QuestionBank, QuestionFolder
from app.modules.examination.repository import ExaminationRepository
from app.modules.examination.schemas import (
    QuestionBankCreate, QuestionBankResponse, QuestionCreate, QuestionDeleteResponse,
    QuestionFolderCreate, QuestionFolderResponse, QuestionFolderStatsItem, QuestionFolderStatsResponse,
    QuestionResponse, QuestionUpdate, _validate_question_options,
)
from app.modules.examination.services.helpers import _is_system_admin, _serialize_options, _to_question_response
from app.modules.examination.services.question_extraction_service import QuestionExtractionMixin
from app.modules.system.models import User

class QuestionBankServiceMixin(QuestionExtractionMixin):
    db: AsyncSession
    repo: ExaminationRepository
    course_api: CoursePublicService
    course_api: CoursePublicService

    async def _assert_instructor(self, course_id: uuid.UUID, actor: User) -> ContextualRole:
        role = await self.course_public.assert_course_role(
            course_id=course_id,
            user_id=actor.id,
            allowed_roles=(ContextualRole.INSTRUCTOR, ContextualRole.TA),
            is_admin=_is_system_admin(actor),
        )
        return role or ContextualRole.INSTRUCTOR

    async def _assert_course_member(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> ContextualRole:
        role = await self.course_public.assert_course_role(
            course_id=course_id,
            user_id=actor.id,
            allowed_roles=(
                ContextualRole.INSTRUCTOR,
                ContextualRole.TA,
                ContextualRole.STUDENT,
            ),
            is_admin=_is_system_admin(actor),
        )
        return role or ContextualRole.STUDENT

    async def _validate_lo_in_course(
        self,
        course_id: uuid.UUID,
        lo_id: Optional[uuid.UUID],
    ) -> None:
        if lo_id is None:
            return
        los = await self.course_public.get_learning_objectives(course_id)
        if not any(lo.id == lo_id for lo in los):
            raise ExaminationValidationException(
                detail="Chuan dau ra (LO) khong ton tai trong mon hoc nay.",
                field="lo_id",
            )

    # ------------------------------------------------------------------
    # Question Folders (TV3 Feature)
    # ------------------------------------------------------------------
    async def create_question_folder(
        self,
        course_id: uuid.UUID,
        payload: QuestionFolderCreate,
        actor: User,
    ) -> QuestionFolderResponse:
        await self._assert_instructor(course_id, actor)
        folder = QuestionFolder(
            course_id=course_id,
            folder_name=payload.folder_name,
            parent_folder_id=payload.parent_folder_id,
            created_by=actor.id,
        )
        await self.repo.create_question_folder(folder)
        return QuestionFolderResponse(
            id=folder.id,
            course_id=folder.course_id,
            folder_name=folder.folder_name,
            parent_folder_id=folder.parent_folder_id,
            created_by=folder.created_by,
            created_at=folder.created_at,
        )

    async def list_question_folders(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> List[QuestionFolderResponse]:
        await self._assert_instructor(course_id, actor)
        folders = await self.repo.list_question_folders_by_course(course_id)
        return [
            QuestionFolderResponse(
                id=f.id,
                course_id=f.course_id,
                folder_name=f.folder_name,
                parent_folder_id=f.parent_folder_id,
                created_by=f.created_by,
                created_at=f.created_at,
            )
            for f in folders
        ]

    async def delete_question_folder(
        self,
        folder_id: uuid.UUID,
        actor: User,
    ) -> None:
        folder = await self.repo.get_question_folder_by_id(folder_id)
        if folder is None:
            raise ExaminationNotFoundException("Khong tim thay thu muc cau hoi.")
        await self._assert_instructor(folder.course_id, actor)
        await self.repo.delete_question_folder(folder)

    # ------------------------------------------------------------------
    # Question Banks (T2-P-M4-01)
    # ------------------------------------------------------------------
    async def list_question_banks(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> List[QuestionBankResponse]:
        await self._assert_instructor(course_id, actor)
        banks = await self.repo.list_question_banks_by_course(course_id)
        counts = await self.repo.count_active_questions_by_banks([b.id for b in banks])
        return [
            QuestionBankResponse(
                id=b.id,
                course_id=b.course_id,
                category_name=b.category_name,
                question_count=counts.get(b.id, 0),
                created_at=b.created_at,
            )
            for b in banks
        ]

    async def create_question_bank(
        self,
        course_id: uuid.UUID,
        payload: QuestionBankCreate,
        actor: User,
    ) -> QuestionBankResponse:
        await self._assert_instructor(course_id, actor)
        bank = QuestionBank(
            course_id=course_id,
            category_name=payload.category_name,
        )
        await self.repo.create_question_bank(bank)
        return QuestionBankResponse(
            id=bank.id,
            course_id=bank.course_id,
            category_name=bank.category_name,
            question_count=0,
            created_at=bank.created_at,
        )

    async def delete_question_bank(
        self,
        bank_id: uuid.UUID,
        actor: User,
    ) -> None:
        bank = await self.repo.get_question_bank_by_id(bank_id)
        if bank is None:
            raise ExaminationNotFoundException("Khong tim thay danh muc ngan hang cau hoi.")
        await self._assert_instructor(bank.course_id, actor)
        await self.repo.delete_question_bank(bank)

    # ------------------------------------------------------------------
    # Questions (T2-P-M4-01)
    # ------------------------------------------------------------------
    async def list_questions(
        self,
        course_id: uuid.UUID,
        actor: User,
        bank_id: Optional[uuid.UUID] = None,
        lo_id: Optional[uuid.UUID] = None,
        bloom_level: Optional[str] = None,
        search_query: Optional[str] = None,
    ) -> List[QuestionResponse]:
        await self._assert_instructor(course_id, actor)
        questions = await self.repo.list_questions_by_course(
            course_id=course_id,
            bank_id=bank_id,
            lo_id=lo_id,
            bloom_level=bloom_level,
            search_query=search_query,
            include_inactive=False,
        )
        return [_to_question_response(q) for q in questions]

    async def create_question(
        self,
        course_id: uuid.UUID,
        payload: QuestionCreate,
        actor: User,
    ) -> QuestionResponse:
        await self._assert_instructor(course_id, actor)
        bank = await self.repo.get_question_bank_by_id(payload.bank_id)
        if bank is None or bank.course_id != course_id:
            raise ExaminationNotFoundException(
                "Danh muc ngan hang cau hoi khong ton tai trong mon hoc nay."
            )

        await self._validate_lo_in_course(course_id, payload.lo_id)

        now = datetime.now(timezone.utc)
        question = Question(
            bank_id=payload.bank_id,
            folder_id=payload.folder_id,
            lo_id=payload.lo_id,
            bloom_level=payload.bloom_level.value,
            difficulty=payload.difficulty,
            source_ref=payload.source_ref,
            question_text=payload.question_text,
            question_type=payload.question_type.value,
            default_points=payload.default_points,
            options=_serialize_options(payload.options),
            explanation=payload.explanation,
            is_active=True,
            created_at=now,
            updated_at=now,
        )
        await self.repo.create_question(question)
        return _to_question_response(question)

    async def update_question(
        self,
        question_id: uuid.UUID,
        payload: QuestionUpdate,
        actor: User,
    ) -> QuestionResponse:
        question = await self.repo.get_question_by_id(question_id, include_inactive=False)
        if question is None:
            raise ExaminationNotFoundException("Khong tim thay cau hoi.")

        current_bank = await self.repo.get_question_bank_by_id(question.bank_id)
        if current_bank is None:
            raise ExaminationNotFoundException("Khong tim thay danh muc ngan hang cau hoi.")
        await self._assert_instructor(current_bank.course_id, actor)

        if payload.bank_id is not None and payload.bank_id != question.bank_id:
            target_bank = await self.repo.get_question_bank_by_id(payload.bank_id)
            if target_bank is None or target_bank.course_id != current_bank.course_id:
                raise ExaminationNotFoundException(
                    "Danh muc ngan hang dich khong thuoc cung mon hoc."
                )
            question.bank_id = payload.bank_id

        if payload.lo_id is not None:
            await self._validate_lo_in_course(current_bank.course_id, payload.lo_id)
            question.lo_id = payload.lo_id

        effective_type = payload.question_type or QuestionType(question.question_type)
        if payload.options is not None:
            try:
                _validate_question_options(effective_type, payload.options)
            except ValueError as exc:
                raise ExaminationValidationException(str(exc), field="options") from exc
            question.options = _serialize_options(payload.options)
        elif payload.question_type is not None:
            existing_opts = [
                QuestionOptionSchema(
                    id=str(o.get("id") or o.get("key") or ""),
                    key=str(o.get("key") or ""),
                    text=str(o.get("text") or ""),
                    is_correct=bool(o.get("is_correct", False)),
                )
                for o in (question.options or [])
            ]
            try:
                _validate_question_options(effective_type, existing_opts)
            except ValueError as exc:
                raise ExaminationValidationException(str(exc), field="question_type") from exc

        if payload.folder_id is not None:
            question.folder_id = payload.folder_id
        if payload.difficulty is not None:
            question.difficulty = payload.difficulty.strip().upper()
        if payload.source_ref is not None:
            question.source_ref = payload.source_ref
        if payload.bloom_level is not None:
            question.bloom_level = payload.bloom_level.value
        if payload.question_text is not None:
            question.question_text = payload.question_text
        if payload.question_type is not None:
            question.question_type = payload.question_type.value
        if payload.default_points is not None:
            question.default_points = payload.default_points
        if payload.explanation is not None:
            question.explanation = payload.explanation

        question.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        return _to_question_response(question)

    async def delete_question(
        self,
        question_id: uuid.UUID,
        actor: User,
    ) -> QuestionDeleteResponse:
        """
        Delete a question while preserving Tier-1 Snapshot referential integrity:
        Soft-deletes (`is_active = False`, `deleted_at = NOW()`) if ever snapshotted into
        `examination.quiz_questions`; physically deletes otherwise.
        """
        question = await self.repo.get_question_by_id(question_id, include_inactive=False)
        if question is None:
            raise ExaminationNotFoundException("Khong tim thay cau hoi.")

        bank = await self.repo.get_question_bank_by_id(question.bank_id)
        if bank is None:
            raise ExaminationNotFoundException("Khong tim thay danh muc ngan hang cau hoi.")
        await self._assert_instructor(bank.course_id, actor)

        soft_deleted = await self.repo.delete_question_respecting_snapshot(question)
        msg = (
            "Cau hoi da tung duoc chup Snapshot vao de thi nen da duoc xoa mem (an khoi ngan hang)."
            if soft_deleted
            else "Da xoa vinh vien cau hoi khoi ngan hang."
        )
        return QuestionDeleteResponse(
            question_id=question_id,
            soft_deleted=soft_deleted,
            message=msg,
        )

    # ------------------------------------------------------------------
    # Quizzes, Tier-1 Snapshots & Security Room Settings (T2-P-M4-01..02)
    # ------------------------------------------------------------------

    async def get_question_folder_stats(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> QuestionFolderStatsResponse:
        """Return question breakdown per folder and difficulty for exam builder (T2-P-M4-02)."""
        await self._assert_course_member(course_id, actor)
        stats = await self.repo.get_question_folder_stats(course_id)
        folder_items = [QuestionFolderStatsItem(**item) for item in stats]
        by_folder: Dict[str, int] = {}
        by_diff: Dict[str, int] = {"EASY": 0, "MEDIUM": 0, "HARD": 0}
        total_q = 0
        for item in folder_items:
            total_q += item.total
            by_diff["EASY"] += item.EASY
            by_diff["MEDIUM"] += item.MEDIUM
            by_diff["HARD"] += item.HARD
            if item.folder_id is not None:
                by_folder[str(item.folder_id)] = item.total
        return QuestionFolderStatsResponse(
            folders=folder_items,
            total_questions=total_q,
            folders_count=len(by_folder),
            by_folder=by_folder,
            by_difficulty=by_diff,
        )
