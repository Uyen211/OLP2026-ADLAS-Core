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
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.enums import GradeReleasePolicy, QuestionType, SubmissionStatus
from app.modules.examination.exceptions import (
    ExaminationForbiddenException, ExaminationNotFoundException, ExaminationStateException, ExaminationValidationException,
)
from app.modules.examination.models import ManualScoreAdjustment, Quiz, QuizAttemptQuestion, QuizSubmission
from app.modules.examination.repository import ExaminationRepository
from app.modules.examination.schemas import (
    AttemptResultResponse, ManualScoreAdjustmentRequest, ManualScoreAdjustmentResponse, ResultQuestionAnalysis,
)
from app.modules.examination.scoring import compute_quiz_score_scale_10, score_question_from_snapshot
from app.modules.examination.services.helpers import (
    _ensure_utc, _is_system_admin, _normalize_selected_keys, _to_regrade_summary, resolve_grade_release_window,
)
from app.modules.system.models import User, UserNotification

class QuizGradingSyncServiceMixin:
    db: AsyncSession
    repo: ExaminationRepository
    course_api: CoursePublicService

    async def _emit_grade_revision(
        self,
        quiz: Quiz,
        submission: QuizSubmission,
        *,
        source_type: str = "SYSTEM",
        source_ref: Optional[uuid.UUID] = None,
        actor_id: Optional[uuid.UUID] = None,
        reason: Optional[str] = None,
        force_sync: bool = False,
    ) -> None:
        """Publish a revised official score to the Gradebook integration contract."""
        if (
            not force_sync
            and quiz.grades_published_at is None
            and quiz.grade_release_policy != GradeReleasePolicy.IMMEDIATE.value
        ):
            return
        all_user_submissions = await self.repo.list_submitted_submissions_by_quiz(quiz.id)
        eligible_submissions = [
            item
            for item in all_user_submissions
            if item.user_id == submission.user_id
            and not (item.is_flagged and not item.review_decision)
            and (item.final_score is not None or item.auto_score is not None)
        ]
        best_submission = max(
            eligible_submissions,
            key=lambda item: item.final_score if item.final_score is not None else item.auto_score,
            default=None,
        )
        best_score = (
            (best_submission.final_score if best_submission.final_score is not None else best_submission.auto_score)
            if best_submission is not None else Decimal("0.00")
        )
        if quiz.grade_group_id:
            from app.modules.gradebook.public_api import GradebookPublicService
            gradebook = GradebookPublicService(self.db)
            column = await gradebook.register_source_column(
                course_id=quiz.course_id, group_id=quiz.grade_group_id,
                item_type="EXAMINATION", item_id=quiz.id, title=quiz.title,
                max_points=Decimal("10"), multiplier=Decimal(str(quiz.grade_multiplier)),
            )
            await gradebook.upsert_published_score(
                course_id=quiz.course_id, column_id=column.id, user_id=submission.user_id,
                score=best_score,
                source_type=source_type,
                source_ref=source_ref or (best_submission.id if best_submission else submission.id),
                actor_id=actor_id,
                reason=reason or "Cập nhật điểm bài thi Examination",
            )
        await self.repo.enqueue_outbox_event(
            event_type="examination.grade_revised",
            aggregate_type="QuizGrade",
            aggregate_id=submission.id,
            payload={
                "schema_version": 1,
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(submission.id),
                "user_id": str(submission.user_id),
                "attempt_number": submission.attempt_number,
                "score": float(submission.final_score or Decimal("0.00")),
                "best_score": float(best_score),
                "score_scale": 10,
                "changed_at": datetime.now(timezone.utc).isoformat(),
            },
        )

    # ------------------------------------------------------------------
    # Exam Taking, Resume Exam, Autosave & Scoring (T2-P-M4-03)
    # ------------------------------------------------------------------
    def _evaluate_submission(
        self,
        attempt_questions: Sequence[QuizAttemptQuestion],
        student_answers: Dict[str, Any],
        manual_scores: Optional[Dict[str, Any]] = None,
    ) -> Tuple[Decimal, List[ResultQuestionAnalysis], List[Dict[str, Any]]]:
        earned_list: List[Decimal] = []
        max_list: List[Decimal] = []
        analyses: List[ResultQuestionAnalysis] = []
        outcomes: List[Dict[str, Any]] = []

        for aq in attempt_questions:
            raw_ans = student_answers.get(str(aq.id))
            options_snapshot = list(aq.options_snapshot or [])

            if aq.question_type == QuestionType.ESSAY.value:
                score_value = (manual_scores or {}).get(str(aq.id))
                earned = Decimal(str(score_value)) if score_value is not None else Decimal("0")
                if isinstance(raw_ans, str):
                    essay_text = raw_ans.strip() or None
                elif isinstance(raw_ans, list) and raw_ans:
                    essay_text = str(raw_ans[0]).strip() or None
                else:
                    essay_text = None

                analyses.append(
                    ResultQuestionAnalysis(
                        attempt_question_id=aq.id,
                        question_order=aq.question_order,
                        question_type=QuestionType(aq.question_type),
                        question_text=aq.question_text,
                        default_points=aq.default_points,
                        earned_points=earned,
                        is_correct=earned >= aq.default_points and aq.default_points > Decimal("0"),
                        selected_keys=[],
                        correct_keys=[],
                        essay_answer=essay_text,
                        options_snapshot=options_snapshot,
                        explanation_snapshot=aq.explanation_snapshot,
                    )
                )
                outcomes.append(
                    {
                        "attempt_question_id": str(aq.id),
                        "question_id": str(aq.question_id) if aq.question_id else None,
                        "lo_id": str(aq.lo_id) if aq.lo_id else None,
                        "earned_points": float(earned),
                        "max_points": float(aq.default_points),
                        "is_correct": False,
                        "pending_manual_grading": score_value is None,
                    }
                )
                earned_list.append(earned)
                max_list.append(aq.default_points)
                continue

            selected_keys = _normalize_selected_keys(raw_ans)
            correct_keys = [
                str(o.get("key") or o.get("id") or "").strip().upper()
                for o in options_snapshot
                if bool(o.get("is_correct"))
            ]
            earned = score_question_from_snapshot(
                question_type=aq.question_type,
                options_snapshot=options_snapshot,
                selected_keys=selected_keys,
                default_points=aq.default_points,
            )
            earned_list.append(earned)
            max_list.append(aq.default_points)
            is_full = earned >= aq.default_points and aq.default_points > Decimal("0")

            analyses.append(
                ResultQuestionAnalysis(
                    attempt_question_id=aq.id,
                    question_order=aq.question_order,
                    question_type=QuestionType(aq.question_type),
                    question_text=aq.question_text,
                    default_points=aq.default_points,
                    earned_points=earned,
                    is_correct=is_full,
                    selected_keys=selected_keys,
                    correct_keys=correct_keys,
                    essay_answer=None,
                    options_snapshot=options_snapshot,
                    explanation_snapshot=aq.explanation_snapshot,
                )
            )
            outcomes.append(
                {
                    "attempt_question_id": str(aq.id),
                    "question_id": str(aq.question_id) if aq.question_id else None,
                    "lo_id": str(aq.lo_id) if aq.lo_id else None,
                    "earned_points": float(earned),
                    "max_points": float(aq.default_points),
                    "is_correct": is_full,
                }
            )

        scale_10_score = compute_quiz_score_scale_10(earned_list, max_list)
        return scale_10_score, analyses, outcomes


    async def manually_adjust_submission_score(
        self,
        submission_id: uuid.UUID,
        payload: ManualScoreAdjustmentRequest,
        actor: User,
    ) -> ManualScoreAdjustmentResponse:
        """Correct exactly one submitted attempt without creating an appeal request."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay bai thi.")
        if submission.status in {SubmissionStatus.IN_PROGRESS.value, SubmissionStatus.REGRADE_PENDING.value}:
            raise ExaminationStateException("Bai thi dang lam hoac co phuc khao cho; chua the chinh diem truc tiep.")
        quiz = await self.repo.get_quiz_by_id(submission.quiz_id)
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")
        await self._assert_instructor(quiz.course_id, actor)
        previous_score = submission.final_score
        if previous_score is None:
            previous_score = submission.auto_score if submission.auto_score is not None else Decimal("0.00")
        previous_score = Decimal(str(previous_score))
        new_score = Decimal(str(payload.new_score)).quantize(Decimal("0.01"))

        effective_reason = (
            (payload.reason or "").strip()
            or "Giảng viên điều chỉnh điểm bài thi trực tiếp trên hệ thống."
        )
        adjustment = ManualScoreAdjustment(
            quiz_submission_id=submission.id,
            actor_id=actor.id,
            old_score=previous_score,
            new_score=new_score,
            reason=effective_reason,
            feedback=payload.feedback,
        )
        self.db.add(adjustment)
        submission.final_score = new_score
        await self.db.flush()
        await self.repo.enqueue_outbox_event(
            event_type="examination.quiz_score_manually_adjusted",
            aggregate_type="QuizSubmission",
            aggregate_id=submission.id,
            payload={
                "course_id": str(quiz.course_id),
                "quiz_id": str(quiz.id),
                "submission_id": str(submission.id),
                "user_id": str(submission.user_id),
                "adjustment_id": str(adjustment.id),
                "old_score": str(previous_score),
                "new_score": str(new_score),
                "actor_id": str(actor.id),
                "reason": effective_reason,
            },
        )
        self.db.add(UserNotification(
            recipient_id=submission.user_id,
            course_id=quiz.course_id,
            event_type="EXAM_SCORE_ADJUSTED",
            title="Điểm bài thi đã được điều chỉnh",
            body=f"Điểm được cập nhật từ {previous_score} lên {new_score}.",
            target_type="EXAM_SUBMISSION",
            target_id=submission.id,
            target_url=f"/courses/{quiz.course_id}/exams/{quiz.id}/result?submissionId={submission.id}",
            dedupe_key=f"exam-score-adjusted:{adjustment.id}",
            payload={"adjustment_id": str(adjustment.id), "reason": effective_reason,
                     "feedback": payload.feedback, "old_score": str(previous_score),
                     "new_score": str(new_score)},
        ))
        await self._emit_grade_revision(
            quiz,
            submission,
            source_type="MANUAL",
            source_ref=adjustment.id,
            actor_id=actor.id,
            reason=effective_reason,
            force_sync=True,
        )
        from app.modules.gradebook.services.calculation_service import GradebookCalculationService
        await GradebookCalculationService(self.db).recalculate_student(
            quiz.course_id, submission.user_id, triggered_by="EXAM_ADJUSTED"
        )
        await self.db.commit()
        return ManualScoreAdjustmentResponse(
            id=adjustment.id,
            quiz_submission_id=adjustment.quiz_submission_id,
            actor_id=adjustment.actor_id,
            old_score=adjustment.old_score,
            new_score=adjustment.new_score,
            reason=adjustment.reason,
            feedback=adjustment.feedback,
            created_at=adjustment.created_at or datetime.now(timezone.utc),
        )



    async def get_attempt_result(
        self,
        submission_id: uuid.UUID,
        actor: User,
        now: Optional[datetime] = None,
    ) -> AttemptResultResponse:
        """Return exam result and per-question analysis respecting `grade_release_policy`."""
        submission = await self.repo.get_submission_by_id(submission_id)
        if submission is None:
            raise ExaminationNotFoundException("Khong tim thay bai lam.")

        quiz = None
        if hasattr(self.repo, "get_quiz_by_id"):
            res = self.repo.get_quiz_by_id(submission.quiz_id)
            if hasattr(res, "__await__"):
                quiz = await res
            elif isinstance(res, Quiz):
                quiz = res
        if quiz is None:
            raise ExaminationNotFoundException("Khong tim thay ky thi.")

        role = await self._assert_course_member(quiz.course_id, actor)
        is_instructor = (
            role in (ContextualRole.INSTRUCTOR, ContextualRole.TA)
            or _is_system_admin(actor)
        )
        if not is_instructor and submission.user_id != actor.id:
            raise ExaminationForbiddenException("Ban khong co quyen xem ket qua bai thi nay.")

        if submission.status == SubmissionStatus.IN_PROGRESS.value:
            raise ExaminationStateException("Bai thi dang trong qua trinh lam, chua co ket qua.")

        current_time = _ensure_utc(now or datetime.now(timezone.utc))
        release_info = resolve_grade_release_window(
            policy=quiz.grade_release_policy,
            submitted_at=submission.submitted_at,
            available_until=quiz.available_until,
            grades_published_at=quiz.grades_published_at,
            now=current_time,
        )
        grades_visible = release_info.grades_visible and not (
            submission.is_flagged and not submission.review_decision
        )
        show_details = is_instructor or grades_visible

        questions_analysis: List[ResultQuestionAnalysis] = []
        if show_details:
            attempt_qs = await self.repo.list_attempt_questions(submission.id)
            _, questions_analysis, _ = self._evaluate_submission(
                attempt_qs, dict(submission.student_answers or {}),
                dict(getattr(submission, "manual_scores", None) or {}),
            )
            ai_props = dict(getattr(submission, "ai_essay_proposals", None) or {})
            fb_map = dict(getattr(submission, "essay_feedbacks", None) or {})
            for q_item in questions_analysis:
                qid_str = str(q_item.attempt_question_id)
                if is_instructor and qid_str in ai_props:
                    q_item.ai_essay_proposal = ai_props[qid_str]
                if qid_str in fb_map:
                    q_item.instructor_feedback = fb_map[qid_str]

        regrades = await self.repo.list_regrades_by_submission(submission.id)
        return AttemptResultResponse(
            submission_id=submission.id,
            quiz_id=quiz.id,
            quiz_title=quiz.title,
            status=SubmissionStatus(submission.status),
            submitted_at=submission.submitted_at,
            grade_release_policy=GradeReleasePolicy(quiz.grade_release_policy),
            grades_visible=is_instructor or grades_visible,
            release_timestamp=release_info.release_timestamp,
            regrade_deadline=release_info.regrade_deadline,
            can_request_regrade=release_info.can_request_regrade,
            auto_score=submission.auto_score if show_details else None,
            final_score=submission.final_score if show_details else None,
            questions=questions_analysis,
            regrades=[_to_regrade_summary(r) for r in regrades],
        )
