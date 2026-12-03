# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""AI Rubric proposal acceptance, batch preview, and official grade synchronization."""

from datetime import datetime, timezone
from decimal import Decimal
import uuid
from typing import Any, Dict, List, Optional

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.assessment.models import AssignmentSubmission
from app.modules.gradebook.models import (
    AIGradingSuggestion, CourseFinalGrade, CourseGradebookLock, Grade,
    GradeAuditLog, GradebookColumn,
)
from app.modules.gradebook.schemas.ai_proposal import (
    BatchPreviewRequest, BatchPreviewResponse, CriterionDecisionRequest, ProposalActionResponse,
)
from app.modules.gradebook.services.ai_proposal_service import AIProposalService
from app.modules.system.models import OutboxEvent, User


class AIGradeApplyService:
    """Applies instructor-approved AI rubric proposals as the single source of truth."""

    def __init__(self, db: AsyncSession, proposal_svc: AIProposalService):
        self.db = db
        self.proposal_svc = proposal_svc

    @staticmethod
    def scores_for_current_rubric(context: Any, rubric_scores: Dict[str, Any]) -> Dict[str, Any]:
        rubric = getattr(context, "rubric", None)
        criteria = getattr(rubric, "criteria", None) or []
        current_ids = {str(criterion.id) for criterion in criteria}
        if not current_ids:
            return {}
        return {str(key): value for key, value in rubric_scores.items() if str(key) in current_ids}

    @staticmethod
    def copy_criteria_proposals(criteria: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return [dict(item) for item in criteria]

    async def _latest_for_update(self, submission_id: uuid.UUID) -> Optional[AIGradingSuggestion]:
        result = await self.db.execute(
            select(AIGradingSuggestion)
            .where(AIGradingSuggestion.submission_id == submission_id)
            .order_by(AIGradingSuggestion.created_at.desc())
            .limit(1)
            .with_for_update()
        )
        return result.scalar_one_or_none()

    def _assert_proposal_fresh(self, row: AIGradingSuggestion, context: Any) -> None:
        if row.submission_version != context.submission_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-STALE", "Bài nộp đã đổi phiên bản; hãy tạo đề xuất mới.")
        if row.rubric_version is not None:
            if context.rubric is None or row.rubric_version != context.rubric.version:
                raise self.proposal_svc.error(409, "E-AIGRADE-STALE", "Bài nộp hoặc rubric đã đổi phiên bản; hãy tạo đề xuất mới.")

    async def decide(
        self, submission_id: uuid.UUID, criterion_id: uuid.UUID, action: str,
        payload: CriterionDecisionRequest, actor: User,
    ) -> ProposalActionResponse:
        context = await self.proposal_svc.authorize_submission(submission_id, actor)
        row = await self._latest_for_update(submission_id)
        if row is None:
            raise self.proposal_svc.error(404, "E-AIGRADE-NOTFOUND", "Chưa có đề xuất AI cho bài nộp này.")
        if row.version != payload.expected_proposal_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-VERSION", "Đề xuất đã được cập nhật; tải lại trước khi thao tác.")
        self._assert_proposal_fresh(row, context)
        if await self.proposal_svc.current_grade_version(context) != payload.expected_grade_version or row.base_grade_version != payload.expected_grade_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã được cập nhật sau khi tạo đề xuất; tải lại và tạo đề xuất mới.")
        criteria = self.copy_criteria_proposals(row.criteria_proposals or [])
        item = next((x for x in criteria if x.get("criterion_id") == str(criterion_id)), None)
        if item is None:
            raise self.proposal_svc.error(404, "E-AIGRADE-CRITERION", "Không tìm thấy tiêu chí trong đề xuất.")
        if action == "reject":
            item["action"] = "REJECTED"
            item["final_score"] = None
            official, grade_version = None, 0
        else:
            score = payload.score if payload.score is not None else item.get("suggested_score")
            if score is None:
                raise self.proposal_svc.error(422, "E-AIGRADE-SCORE", "Tiêu chí không có điểm đề xuất hợp lệ; nhập điểm thủ công.")
            decimal_score = Decimal(str(score))
            max_points = Decimal(str(item["max_points"]))
            if decimal_score < 0 or decimal_score > max_points:
                raise self.proposal_svc.error(422, "E-AIGRADE-SCORE", "Điểm nằm ngoài thang điểm của tiêu chí.")
            item["final_score"] = str(decimal_score.quantize(Decimal("0.01")))
            item["action"] = "ACCEPTED" if payload.score is None else "EDITED"
            official, grade_version = await self.sync_official_grade(context, criteria, actor, row.id, payload.expected_grade_version)
            row.base_grade_version = grade_version
        row.criteria_proposals = criteria
        row.version += 1
        await self.db.flush()
        await self.db.commit()
        await self.db.refresh(row)
        return ProposalActionResponse(proposal=self.proposal_svc.to_response(row), official_score=official, grade_version=grade_version)

    async def preview_accept_all(
        self, submission_id: uuid.UUID, payload: BatchPreviewRequest, actor: User,
    ) -> BatchPreviewResponse:
        context = await self.proposal_svc.authorize_submission(submission_id, actor)
        row = await self._latest_for_update(submission_id)
        if row is None or row.version != payload.expected_proposal_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-VERSION", "Đề xuất chưa có hoặc đã thay đổi; tải lại trước khi xem trước.")
        self._assert_proposal_fresh(row, context)
        column, grade = await self.grade_target(context)
        current_version = await self.proposal_svc.current_grade_version(context)
        if current_version != payload.expected_grade_version or row.base_grade_version != payload.expected_grade_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã thay đổi; tải lại đề xuất trước khi xem trước.")
        criteria = self.copy_criteria_proposals(row.criteria_proposals or [])
        count = 0
        rubric_scores = self.scores_for_current_rubric(context, dict(grade.rubric_scores or {}) if grade else {})
        for item in criteria:
            if item.get("suggested_score") is not None and item.get("evidence_basis") and item.get("rationale") and item.get("action") != "REJECTED":
                item["final_score"] = item["suggested_score"]
                item["action"] = "ACCEPTED"
                rubric_scores[item["criterion_id"]] = item["final_score"]
                count += 1
        if not count:
            raise self.proposal_svc.error(409, "E-AIGRADE-NO-EVIDENCE", "Không có tiêu chí nào đủ nguồn bài nộp/Viva và lý do để áp dụng.")
        rubric_total = sum((Decimal(str(value)) for value in rubric_scores.values()), Decimal("0"))
        max_total = context.rubric.total_points if context.rubric else sum(
            (Decimal(str(item["max_points"])) for item in criteria), Decimal("0")
        )
        scaled_score = (rubric_total / max_total * Decimal(str(column.max_points))) if max_total else Decimal("0")
        scaled_score = max(Decimal("0"), min(Decimal(str(column.max_points)), scaled_score))
        score = max(Decimal("0"), scaled_score - context.late_penalty).quantize(Decimal("0.01"))
        return BatchPreviewResponse(
            proposal_id=row.id, proposal_version=row.version, criteria_count=count,
            rubric_total=rubric_total, scaled_gradebook_score=scaled_score.quantize(Decimal("0.01")),
            late_penalty=context.late_penalty, final_score=score, grade_version=current_version,
        )

    async def accept_all(
        self, submission_id: uuid.UUID, payload: BatchPreviewRequest, actor: User,
    ) -> ProposalActionResponse:
        context = await self.proposal_svc.authorize_submission(submission_id, actor)
        row = await self._latest_for_update(submission_id)
        if row is None or row.version != payload.expected_proposal_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-VERSION", "Đề xuất đã thay đổi sau khi xem trước.")
        self._assert_proposal_fresh(row, context)
        await self.grade_target(context)
        current_version = await self.proposal_svc.current_grade_version(context)
        if current_version != payload.expected_grade_version or row.base_grade_version != payload.expected_grade_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã thay đổi sau bước xem trước.")
        criteria = self.copy_criteria_proposals(row.criteria_proposals or [])
        accepted = 0
        for item in criteria:
            if item.get("suggested_score") is not None and item.get("evidence_basis") and item.get("rationale") and item.get("action") != "REJECTED":
                item["final_score"] = item["suggested_score"]
                item["action"] = "ACCEPTED"
                accepted += 1
        if accepted == 0:
            raise self.proposal_svc.error(409, "E-AIGRADE-NO-EVIDENCE", "Không có tiêu chí nào đủ nguồn bài nộp/Viva và lý do để áp dụng.")
        official, grade_version = await self.sync_official_grade(context, criteria, actor, row.id, payload.expected_grade_version)
        row.base_grade_version = grade_version
        row.criteria_proposals = criteria
        row.version += 1
        await self.db.flush()
        await self.db.commit()
        await self.db.refresh(row)
        return ProposalActionResponse(proposal=self.proposal_svc.to_response(row), official_score=official, grade_version=grade_version)

    async def grade_target(self, context: Any):
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{context.course_id}", 0)
        )))
        item_ids = [cid for cid in (getattr(context, "milestone_id", None), context.assignment_id) if cid is not None]
        cols = (await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == context.course_id,
            GradebookColumn.item_type == "ASSIGNMENT",
            GradebookColumn.item_id.in_(item_ids),
            GradebookColumn.is_active.is_(True),
        ).with_for_update())).scalars().all()
        column = next((c for c in cols if c.item_id == getattr(context, "milestone_id", None)), cols[0] if cols else None)
        if column is None:
            raise self.proposal_svc.error(409, "E-AIGRADE-COLUMN", "Bài tập chưa được liên kết với cột sổ điểm đang hoạt động.")
        lock = await self.db.scalar(select(CourseGradebookLock).where(
            CourseGradebookLock.course_id == context.course_id,
        ).with_for_update())
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise self.proposal_svc.error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể cập nhật điểm.")
        grade = await self.db.scalar(select(Grade).where(
            Grade.column_id == column.id, Grade.user_id == context.student_id,
        ).with_for_update())
        return column, grade

    async def sync_official_grade(
        self, context: Any, criteria: List[Dict[str, Any]],
        actor: User, proposal_id: uuid.UUID, expected_grade_version: int,
    ):
        column, primary_grade = await self.grade_target(context)
        if await self.proposal_svc.current_grade_version(context) != expected_grade_version:
            raise self.proposal_svc.error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã được cập nhật; tải lại trước khi áp dụng đề xuất.")
        rubric_scores = self.scores_for_current_rubric(context, dict(primary_grade.rubric_scores or {}) if primary_grade else {})
        for item in criteria:
            if item.get("final_score") is not None and item.get("action") in {"ACCEPTED", "EDITED"}:
                rubric_scores[item["criterion_id"]] = float(item["final_score"])
        raw_total = sum((Decimal(str(value)) for value in rubric_scores.values()), Decimal("0"))
        rubric_total = context.rubric.total_points if context.rubric else sum(
            (Decimal(str(item["max_points"])) for item in criteria), Decimal("0")
        )
        raw_total = max(Decimal("0"), min(rubric_total, raw_total))
        official = (raw_total / rubric_total * Decimal(str(column.max_points))) if rubric_total else Decimal("0")
        official = max(Decimal("0"), min(Decimal(str(column.max_points)), official - context.late_penalty)).quantize(Decimal("0.01"))
        beneficiary_ids = tuple(getattr(context, "group_beneficiary_snapshot", ()) or ()) or (context.student_id,)
        grade_result = await self.db.execute(select(Grade).where(
            Grade.column_id == column.id, Grade.user_id.in_(beneficiary_ids),
        ).with_for_update())
        grade_by_user = {grade.user_id: grade for grade in grade_result.scalars().all()}
        applied_versions: list[int] = []
        now = datetime.now(timezone.utc)
        for beneficiary_id in beneficiary_ids:
            grade = grade_by_user.get(beneficiary_id)
            if grade is None:
                grade = Grade(column_id=column.id, user_id=beneficiary_id, version=0)
                self.db.add(grade)
                await self.db.flush()
            old_score = grade.official_score
            grade.official_score = official
            grade.rubric_scores = dict(rubric_scores)
            grade.graded_by = actor.id
            grade.graded_at = now
            grade.source_type = "MANUAL"
            grade.source_ref = context.submission_id
            grade.submission_id = context.submission_id
            grade.is_overridden = True
            grade.override_reason = "Giảng viên chấp nhận/chỉnh sửa AI rubric proposal"
            grade.version += 1
            applied_versions.append(grade.version)
            self.db.add(GradeAuditLog(
                actor_id=actor.id, course_id=context.course_id, student_id=beneficiary_id,
                column_id=column.id, grade_id=grade.id,
                action_type="AI_RUBRIC_ACCEPTED", entity_name="AIGradingSuggestion",
                entity_id=proposal_id, old_score=old_score, new_score=official,
                old_values={"version": grade.version - 1},
                new_values={"version": grade.version, "rubric_scores": rubric_scores, "group_submission_id": str(context.submission_id)},
                reason="Explicit instructor acceptance from AI rubric proposal",
            ))
            self.db.add(OutboxEvent(
                event_type="gradebook.grade.updated", aggregate_type="Grade",
                aggregate_id=grade.id,
                payload={"course_id": str(context.course_id), "column_id": str(column.id),
                         "user_id": str(beneficiary_id), "official_score": str(official),
                         "version": grade.version, "source": "AI_RUBRIC_ACCEPTED", "rubric_scores": rubric_scores},
                status="PENDING",
            ))
            final = await self.db.get(CourseFinalGrade, (context.course_id, beneficiary_id))
            if final:
                final.is_provisional = True
        submission = await self.db.get(AssignmentSubmission, context.submission_id)
        if submission is not None:
            submission._teacher_grade = float(official)
            submission.status = "GRADED"
        await self.db.flush()
        from app.modules.gradebook.services.calculation_service import GradebookCalculationService

        calc = GradebookCalculationService(self.db)
        for beneficiary_id in beneficiary_ids:
            await calc.recalculate_student(context.course_id, beneficiary_id, triggered_by="AI_RUBRIC_ACCEPTED")
        await self.db.flush()
        return official, max(applied_versions, default=0)
