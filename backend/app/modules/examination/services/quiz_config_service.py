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

from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List, Optional, Tuple
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import BloomLevel, ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import QuestionType, QuizStatus
from app.modules.examination.exceptions import (
    ExaminationForbiddenException, ExaminationNotFoundException, ExaminationStateException, InsufficientQuestionsException,
)
from app.modules.examination.models import Question, Quiz, QuizSubmission
from app.modules.examination.passcode_cipher import encrypt_exam_passcode
from app.modules.examination.repository import ExaminationRepository
from app.modules.examination.schemas import (
    PasscodeRegenerateResponse, PublishGradesResponse, QuizCreate, QuizDetailResponse,
    QuizMatrixRuleSchema, QuizSummaryResponse,
)
from app.modules.examination.schemas.quiz import QuizSettingsUpdate
from app.modules.examination.security_rules import generate_passcode, hash_exam_passcode, validate_exam_window
from app.modules.examination.snapshot import build_quiz_question_snapshots
from app.modules.examination.services.helpers import (
    _ensure_utc, _is_system_admin, _to_quiz_question_response, _to_quiz_summary, _validate_security_and_attempts,
)
from app.modules.examination.services.quiz_draw_helper import QuizDrawHelperMixin
from app.modules.examination.services.quiz_grade_link_helper import (
    publish_quiz_grades_helper,
    resolve_quiz_grade_meta,
    sync_quiz_grade_link,
)
from app.modules.examination.services.quiz_analytics_service import compute_quiz_analytics
from app.modules.system.models import User

class QuizConfigServiceMixin(QuizDrawHelperMixin):
    db: AsyncSession
    repo: ExaminationRepository
    course_api: CoursePublicService
    async def list_quizzes(
        self,
        course_id: uuid.UUID,
        actor: User,
    ) -> List[QuizSummaryResponse]:
        role = await self._assert_course_member(course_id, actor)
        is_instructor = role in (ContextualRole.INSTRUCTOR, ContextualRole.TA) or _is_system_admin(actor)

        quizzes = await self.repo.list_quizzes_by_course(course_id)
        results: List[QuizSummaryResponse] = []
        for quiz in quizzes:
            if not is_instructor and quiz.status == QuizStatus.DRAFT.value:
                continue
            snapshots = await self.repo.list_quiz_questions(quiz.id)
            has_essay = any(qq.question_type == QuestionType.ESSAY.value for qq in snapshots)
            g_cat, g_weight = await resolve_quiz_grade_meta(self.db, quiz)
            results.append(
                _to_quiz_summary(
                    quiz=quiz,
                    question_count=len(snapshots),
                    include_sensitive=is_instructor,
                    has_essay=has_essay,
                    grade_category=g_cat,
                    weight_percent=g_weight,
                )
            )
        from app.modules.examination.services.quiz_analytics_service import enrich_quiz_summaries
        await enrich_quiz_summaries(self.db, course_id, results, actor, is_instructor)
        return results

    async def create_quiz(
        self,
        course_id: uuid.UUID,
        payload: QuizCreate,
        actor: User,
    ) -> QuizDetailResponse:
        await self._assert_instructor(course_id, actor)

        validate_exam_window(
            payload.available_from,
            payload.available_until,
            payload.time_limit_mins,
        )
        _validate_security_and_attempts(payload.security_mode, payload.max_attempts)

        selected_questions: List[Question] = []
        if payload.selection_mode == "random_draw" and payload.draw_rules:
            selected_questions = await self._draw_questions_from_draw_rules(
                course_id,
                payload.draw_rules,
            )
        elif payload.matrix_config:
            selected_questions = await self._draw_questions_from_matrix(
                course_id,
                payload.matrix_config,
            )
        elif payload.question_ids:
            selected_questions = await self._draw_questions_by_ids(
                course_id,
                payload.question_ids,
            )

        matrix_json = [
            {
                "bank_id": str(rule.bank_id),
                "bloom_level": rule.bloom_level.value if rule.bloom_level else None,
                "lo_id": str(rule.lo_id) if rule.lo_id else None,
                "count": rule.count,
            }
            for rule in payload.matrix_config
        ]
        draw_rules_json = [
            {
                "folder_id": str(r.folder_id) if r.folder_id else None,
                "bank_id": str(r.bank_id) if r.bank_id else None,
                "difficulty": r.difficulty,
                "count": r.count,
                "points_per_question": float(r.points_per_question),
            }
            for r in payload.draw_rules
        ]

        now = datetime.now(timezone.utc)
        passcode_clean = payload.passcode
        quiz = Quiz(
            course_id=course_id,
            title=payload.title,
            time_limit_mins=payload.time_limit_mins,
            available_from=payload.available_from,
            available_until=payload.available_until,
            late_entry_minutes=payload.late_entry_minutes,
            late_entry_policy=payload.late_entry_policy.value,
            passcode=None,
            passcode_hash=await hash_exam_passcode(passcode_clean),
            passcode_encrypted=encrypt_exam_passcode(passcode_clean),
            grade_release_policy=payload.grade_release_policy.value,
            status=QuizStatus.DRAFT.value,
            security_mode=payload.security_mode.value,
            max_attempts=payload.max_attempts,
            grade_group_id=payload.grade_group_id,
            grade_multiplier=payload.grade_multiplier,
            selection_mode=payload.selection_mode,
            draw_rules_json=draw_rules_json,
            strict_mode_enabled=payload.strict_mode_enabled,
            max_strikes=payload.max_strikes,
            shuffle_questions=payload.shuffle_questions,
            shuffle_options=payload.shuffle_options,
            snapshot_mode=payload.snapshot_mode,
            matrix_config=matrix_json,
            created_by=actor.id,
            created_at=now,
            updated_at=now,
        )
        await self.repo.create_quiz(quiz)
        await sync_quiz_grade_link(
            self.db,
            quiz,
            grade_category=payload.grade_category,
            grade_group_id=payload.grade_group_id,
            weight_percent=payload.weight_percent,
            is_graded=payload.is_graded,
            register_column=True,
        )

        snapshots: List[QuizQuestion] = []
        if selected_questions:
            snapshots = build_quiz_question_snapshots(selected_questions, quiz.id)
            await self.repo.bulk_create_quiz_questions(snapshots)
        await self.db.commit()

        has_essay = any(qq.question_type == QuestionType.ESSAY.value for qq in snapshots)
        g_cat, g_weight = await resolve_quiz_grade_meta(self.db, quiz)
        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=True, has_essay=has_essay, grade_category=g_cat, weight_percent=g_weight)
        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []),
            questions=[
                _to_quiz_question_response(qq, include_answers=True) for qq in snapshots
            ],
        )

    async def get_quiz_detail(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> QuizDetailResponse:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        role = await self._assert_course_member(quiz.course_id, actor)
        is_instructor = role in (ContextualRole.INSTRUCTOR, ContextualRole.TA) or _is_system_admin(actor)

        if not is_instructor and quiz.status == QuizStatus.DRAFT.value:
            raise ExaminationForbiddenException("Ky thi chua duoc xuat ban.")

        snapshots = await self.repo.list_quiz_questions(quiz.id)
        has_essay = any(qq.question_type == QuestionType.ESSAY.value for qq in snapshots)
        g_cat, g_weight = await resolve_quiz_grade_meta(self.db, quiz)
        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=is_instructor, has_essay=has_essay, grade_category=g_cat, weight_percent=g_weight)

        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []) if is_instructor else [],
            questions=[
                _to_quiz_question_response(qq, include_answers=is_instructor)
                for qq in snapshots
            ],
        )

    async def update_quiz_settings(
        self,
        quiz_id: uuid.UUID,
        payload: QuizSettingsUpdate,
        actor: User,
    ) -> QuizDetailResponse:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        validate_exam_window(
            payload.available_from,
            payload.available_until,
            payload.time_limit_mins,
        )
        _validate_security_and_attempts(payload.security_mode, payload.max_attempts)

        if payload.title is not None:
            quiz.title = payload.title.strip()
        quiz.time_limit_mins = payload.time_limit_mins
        quiz.available_from = _ensure_utc(payload.available_from)
        quiz.available_until = _ensure_utc(payload.available_until)
        if quiz.status == QuizStatus.CLOSED.value and quiz.available_until > datetime.now(timezone.utc):
            quiz.status = QuizStatus.PUBLISHED.value
        quiz.late_entry_minutes = payload.late_entry_minutes
        quiz.late_entry_policy = payload.late_entry_policy.value
        if payload.remove_passcode:
            quiz.passcode = None
            quiz.passcode_hash = None
            quiz.passcode_encrypted = None
        elif payload.passcode is not None:
            quiz.passcode = None
            quiz.passcode_hash = await hash_exam_passcode(payload.passcode)
            quiz.passcode_encrypted = encrypt_exam_passcode(payload.passcode)
        quiz.security_mode = payload.security_mode.value
        quiz.max_attempts = payload.max_attempts
        quiz.grade_release_policy = payload.grade_release_policy.value
        quiz.shuffle_questions = payload.shuffle_questions
        quiz.shuffle_options = payload.shuffle_options
        if payload.grade_group_id is not None:
            quiz.grade_group_id = payload.grade_group_id
        if payload.grade_multiplier is not None:
            quiz.grade_multiplier = payload.grade_multiplier
        if payload.selection_mode is not None:
            quiz.selection_mode = payload.selection_mode
        if payload.draw_rules is not None:
            quiz.draw_rules_json = [r.model_dump(mode="json") for r in payload.draw_rules]
        if payload.strict_mode_enabled is not None:
            quiz.strict_mode_enabled = payload.strict_mode_enabled
        if payload.max_strikes is not None:
            quiz.max_strikes = payload.max_strikes
        quiz.updated_at = datetime.now(timezone.utc)
        await sync_quiz_grade_link(
            self.db,
            quiz,
            grade_category=payload.grade_category,
            grade_group_id=payload.grade_group_id,
            weight_percent=payload.weight_percent,
            is_graded=payload.is_graded,
            register_column=True,
        )

        await self.db.flush()
        snapshots = await self.repo.list_quiz_questions(quiz.id)
        has_essay = any(qq.question_type == QuestionType.ESSAY.value for qq in snapshots)
        g_cat, g_weight = await resolve_quiz_grade_meta(self.db, quiz)
        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=True, has_essay=has_essay, grade_category=g_cat, weight_percent=g_weight)
        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []),
            questions=[
                _to_quiz_question_response(qq, include_answers=True) for qq in snapshots
            ],
        )

    async def publish_quiz(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> QuizDetailResponse:
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        if quiz.status == QuizStatus.CLOSED.value:
            raise ExaminationStateException("Khong the xuat ban lai ky thi da dong.")

        validate_exam_window(
            quiz.available_from,
            quiz.available_until,
            quiz.time_limit_mins,
        )

        snapshots = await self.repo.list_quiz_questions(quiz.id)
        if not snapshots and quiz.matrix_config:
            matrix_rules = [
                QuizMatrixRuleSchema(
                    bank_id=uuid.UUID(str(item["bank_id"])),
                    bloom_level=BloomLevel(item["bloom_level"])
                    if item.get("bloom_level")
                    else None,
                    lo_id=uuid.UUID(str(item["lo_id"])) if item.get("lo_id") else None,
                    count=int(item["count"]),
                )
                for item in quiz.matrix_config
            ]
            selected = await self._draw_questions_from_matrix(quiz.course_id, matrix_rules)
            snapshots = build_quiz_question_snapshots(selected, quiz.id)
            await self.repo.bulk_create_quiz_questions(snapshots)

        if not snapshots:
            raise InsufficientQuestionsException(
                detail="De thi phai co it nhat 1 cau hoi da dong bang Snapshot truoc khi xuat ban.",
                requested=1,
                available=0,
            )

        quiz.status = QuizStatus.PUBLISHED.value
        quiz.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        await sync_quiz_grade_link(self.db, quiz, register_column=True)

        has_essay = any(qq.question_type == QuestionType.ESSAY.value for qq in snapshots)
        g_cat, g_weight = await resolve_quiz_grade_meta(self.db, quiz)
        summary = _to_quiz_summary(quiz, len(snapshots), include_sensitive=True, has_essay=has_essay, grade_category=g_cat, weight_percent=g_weight)
        return QuizDetailResponse(
            **summary.model_dump(),
            matrix_config=list(quiz.matrix_config or []),
            questions=[
                _to_quiz_question_response(qq, include_answers=True) for qq in snapshots
            ],
        )

    async def regenerate_passcode(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> PasscodeRegenerateResponse:
        """Subflow A-1 (T2-P-M4-02): Emergency 6-character passcode regeneration."""
        quiz = await self.repo.get_quiz_by_id(quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        await self._assert_instructor(quiz.course_id, actor)

        new_code = generate_passcode()
        quiz.passcode = None
        quiz.passcode_hash = await hash_exam_passcode(new_code)
        quiz.passcode_encrypted = encrypt_exam_passcode(new_code)
        quiz.updated_at = datetime.now(timezone.utc)
        await self.db.flush()

        return PasscodeRegenerateResponse(quiz_id=quiz.id, passcode=new_code)

    async def publish_grades(
        self,
        quiz_id: uuid.UUID,
        actor: User,
    ) -> PublishGradesResponse:
        """Manually publish exam grades and start the 48h regrade window (BR-REG-02)."""
        return await publish_quiz_grades_helper(
            self.db, self.repo, quiz_id, actor, self._assert_instructor
        )

    async def get_quiz_analytics(self, quiz_id: uuid.UUID, actor: User):
        """Return participation, score distribution, and top missed questions."""
        return await compute_quiz_analytics(
            self.db, self.repo, quiz_id, actor, self._assert_instructor
        )
