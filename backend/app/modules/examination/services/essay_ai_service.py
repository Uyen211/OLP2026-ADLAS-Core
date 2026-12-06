# A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""AI-assisted grading service for open-ended ESSAY questions in Examinations."""

from decimal import Decimal, InvalidOperation
import json
from typing import Any, Dict, List, Optional
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ai_gateway.prompts.essay_grading_prompt import build_essay_grading_prompt
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.course.enums import ContextualRole
from app.modules.course.models import Course, LearningObjective
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import QuestionType, SubmissionStatus
from app.modules.examination.exceptions import (
    ExaminationForbiddenException,
    ExaminationNotFoundException,
    ExaminationStateException,
)
from app.modules.examination.models import Quiz, QuizAttemptQuestion, QuizSubmission
from app.modules.examination.services.helpers import _is_system_admin
from app.modules.system.models import User


class EssayAIService:
    """Generates and stores per-question AI essay grading proposals for instructor review."""

    def __init__(self, db: AsyncSession, gateway: Optional[AIGatewayService] = None):
        self.db = db
        self.gateway = gateway or AIGatewayService()

    async def propose_essays(self, submission_id: uuid.UUID, actor: User) -> Dict[str, Any]:
        submission = await self.db.get(QuizSubmission, submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Không tìm thấy bài làm.")
        quiz = await self.db.get(Quiz, submission.quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Không tìm thấy kỳ thi.")

        if not _is_system_admin(actor):
            await CoursePublicService(self.db).assert_course_role(
                quiz.course_id, actor.id, {ContextualRole.INSTRUCTOR, ContextualRole.TA}
            )

        if submission.status == SubmissionStatus.IN_PROGRESS.value:
            raise ExaminationStateException("Bài thi đang làm, chưa nộp để chấm tự luận.")

        attempt_qs = (
            await self.db.execute(
                select(QuizAttemptQuestion)
                .where(QuizAttemptQuestion.submission_id == submission.id)
                .order_by(QuizAttemptQuestion.question_order.asc())
            )
        ).scalars().all()
        essay_qs = [q for q in attempt_qs if q.question_type == QuestionType.ESSAY.value]
        if not essay_qs:
            return {"submission_id": str(submission.id), "proposals": {}}

        course = await self.db.get(Course, quiz.course_id)
        lo_ids = [q.lo_id for q in essay_qs if q.lo_id]
        lo_map: Dict[str, LearningObjective] = {}
        if lo_ids:
            los = (await self.db.execute(select(LearningObjective).where(LearningObjective.id.in_(lo_ids)))).scalars().all()
            lo_map = {str(lo.id): lo for lo in los}

        answers = dict(submission.student_answers or {})
        payload_essays: List[Dict[str, Any]] = []
        for q in essay_qs:
            ans_entry = answers.get(str(q.id))
            student_ans = ans_entry.get("text") if isinstance(ans_entry, dict) else (str(ans_entry) if ans_entry else "")
            lo = lo_map.get(str(q.lo_id)) if q.lo_id else None
            payload_essays.append({
                "attempt_question_id": str(q.id),
                "question_text": q.question_text,
                "max_points": float(q.default_points or 1.0),
                "expected_answer": q.explanation_snapshot or None,
                "lo_code": lo.code if lo else None,
                "lo_description": lo.description if lo else None,
                "bloom_level": q.bloom_level,
                "student_answer": str(student_ans or "").strip(),
            })

        prompt = build_essay_grading_prompt(
            course_title=course.name if course else "",
            quiz_title=quiz.title,
            essays=payload_essays,
        )
        raw_text = await self.gateway._call_gemini_raw(
            prompt, response_mime_type="application/json", temperature=0.0
        )
        parsed = self._parse_proposals(essay_qs, raw_text)
        submission.ai_essay_proposals = parsed
        await self.db.commit()
        return {"submission_id": str(submission.id), "proposals": parsed}

    @staticmethod
    def _parse_proposals(essay_qs: List[QuizAttemptQuestion], raw_text: Optional[str]) -> Dict[str, Dict[str, Any]]:
        by_qid: Dict[str, Dict[str, Any]] = {}
        if raw_text:
            cleaned = raw_text.strip()
            if cleaned.startswith("```json"):
                cleaned = cleaned[7:]
            if cleaned.startswith("```"):
                cleaned = cleaned[3:]
            if cleaned.endswith("```"):
                cleaned = cleaned[:-3]
            try:
                data = json.loads(cleaned.strip())
                for item in data.get("essays") or []:
                    if isinstance(item, dict) and item.get("attempt_question_id"):
                        by_qid[str(item["attempt_question_id"])] = item
            except ValueError:
                pass

        result: Dict[str, Dict[str, Any]] = {}
        for q in essay_qs:
            qid = str(q.id)
            max_pts = Decimal(str(q.default_points or "1.00"))
            raw_item = by_qid.get(qid)
            if not raw_item:
                result[qid] = {
                    "suggested_score": None,
                    "strengths": "",
                    "gaps": "",
                    "rationale": "AI không trả về đề xuất hợp lệ cho câu này. Vui lòng chấm thủ công.",
                }
                continue
            score_val: Optional[float] = None
            try:
                cand = Decimal(str(raw_item.get("suggested_score")))
                if cand.is_finite() and Decimal("0") <= cand <= max_pts:
                    score_val = float(cand.quantize(Decimal("0.01")))
            except (InvalidOperation, TypeError, ValueError):
                pass
            result[qid] = {
                "suggested_score": score_val,
                "strengths": str(raw_item.get("strengths") or "").strip()[:800],
                "gaps": str(raw_item.get("gaps") or "").strip()[:800],
                "rationale": str(raw_item.get("rationale") or "").strip()[:1000],
            }
        return result
