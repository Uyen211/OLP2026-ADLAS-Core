# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Instructor-controlled, evidence-cited AI rubric proposal workflow."""

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import json
import uuid
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ai_gateway.service import AIGatewayService
from app.modules.assessment.public_api import AssessmentPublicService
from app.modules.gradebook.models import (
    AIGradingSuggestion, CourseFinalGrade, CourseGradebookLock, Grade,
    GradeAuditLog, GradebookColumn,
)
from app.modules.gradebook.service import GradebookService
from app.modules.system.models import OutboxEvent, User


class CriterionProposal(BaseModel):
    criterion_id: uuid.UUID
    title: str
    max_points: Decimal
    suggested_score: Optional[Decimal] = None
    confidence: str = "LOW"
    rationale: str = ""
    evidence_basis: List[str] = Field(default_factory=list)
    action: str = "PROPOSED"
    final_score: Optional[Decimal] = None


class AIGradingProposalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    submission_id: uuid.UUID
    evidence_status: str
    status: str
    overall_summary: Optional[str]
    criteria: List[CriterionProposal]
    version: int
    base_grade_version: int
    prompt_version: str
    provider_model: Optional[str] = None
    input_digest_sha256: str
    created_at: datetime


class CriterionDecisionRequest(BaseModel):
    expected_proposal_version: int = Field(..., ge=1)
    expected_grade_version: int = Field(..., ge=0)
    score: Optional[Decimal] = Field(None, ge=0, le=1000)


class ProposalActionResponse(BaseModel):
    proposal: AIGradingProposalResponse
    official_score: Optional[Decimal]
    grade_version: int


class BatchPreviewRequest(BaseModel):
    expected_proposal_version: int = Field(..., ge=1)
    expected_grade_version: int = Field(..., ge=0)


class BatchPreviewResponse(BaseModel):
    proposal_id: uuid.UUID
    proposal_version: int
    criteria_count: int
    rubric_total: Decimal
    scaled_gradebook_score: Decimal
    late_penalty: Decimal
    final_score: Decimal
    grade_version: int


class AIGradingService:
    def __init__(self, db: AsyncSession, gateway: Optional[AIGatewayService] = None):
        self.db = db
        self.assessment = AssessmentPublicService(db)
        self.gateway = gateway or AIGatewayService()

    @staticmethod
    def _error(code: int, reason: str, message: str) -> HTTPException:
        return HTTPException(status_code=code, detail={"code": reason, "message": message})

    @staticmethod
    def _sources(context: Any) -> List[Dict[str, str]]:
        sources: List[Dict[str, str]] = []
        if context.digest_summary and context.digest_summary.strip():
            sources.append({
                "source_id": "submission:saved-summary",
                "label": f"Tóm tắt AI đã lưu · v{context.submission_version}",
                "text": context.digest_summary.strip()[:20_000],
            })
        if context.submission_evidence and context.submission_evidence.strip():
            sources.append({"source_id": "submission:artifact", "label": context.submission_evidence_label or f"Artifact đã lưu · v{context.submission_version}", "text": context.submission_evidence.strip()[:130000]})
        if context.viva:
            answers = context.viva.questions_answers.get("answers", {})
            questions = context.viva.questions_answers.get("questions", [])
            question_by_id = {str(q.get("id")): q for q in questions if isinstance(q, dict)}
            remaining_answer_chars = 25_000
            for answer_id, answer in answers.items():
                if not isinstance(answer, dict) or not str(answer.get("answer_text") or "").strip():
                    continue
                if remaining_answer_chars <= 0:
                    break
                question = question_by_id.get(str(answer_id), {})
                index = question.get("question_index", answer_id)
                answer_text = str(answer.get("answer_text"))[:min(6000, remaining_answer_chars)]
                remaining_answer_chars -= len(answer_text)
                sources.append({"source_id": f"viva:{answer_id}", "label": f"Viva câu {index}", "text": answer_text})
            for index, violation in enumerate(context.viva.violation_logs):
                sources.append({"source_id": f"viva:log:{index}", "label": "Nhật ký Viva", "text": json.dumps(violation, ensure_ascii=False)[:1000], "scoring_allowed": False})
        return sources

    @staticmethod
    def _response(row: AIGradingSuggestion) -> AIGradingProposalResponse:
        criteria = [CriterionProposal.model_validate(item) for item in (row.criteria_proposals or [])]
        return AIGradingProposalResponse(
            id=row.id, submission_id=row.submission_id, evidence_status=row.evidence_status,
            status=row.status, overall_summary=row.overall_summary, criteria=criteria,
            version=row.version, base_grade_version=row.base_grade_version, created_at=row.created_at,
            prompt_version=row.prompt_version, provider_model=row.provider_model,
            input_digest_sha256=row.input_digest_sha256,
        )

    @staticmethod
    def _scores_for_current_rubric(context: Any, rubric_scores: Dict[str, Any]) -> Dict[str, Any]:
        """Ignore stale score keys left by an older rubric version or legacy grading flow."""
        rubric = getattr(context, "rubric", None)
        criteria = getattr(rubric, "criteria", None) or []
        current_ids = {str(criterion.id) for criterion in criteria}
        if not current_ids:
            return {}
        return {str(key): value for key, value in rubric_scores.items() if str(key) in current_ids}

    @staticmethod
    def _copy_criteria_proposals(criteria: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Copy each JSON object before editing so SQLAlchemy detects JSONB changes."""
        return [dict(item) for item in criteria]

    async def _authorize_submission(self, submission_id: uuid.UUID, actor: User, *, include_artifact_evidence: bool = False):
        context = await self.assessment.get_submission_grading_context(
            submission_id, include_artifact_evidence=include_artifact_evidence,
        )
        await GradebookService(self.db)._assert_instructor(context.course_id, actor)
        return context

    async def get_latest(self, submission_id: uuid.UUID, actor: User) -> Optional[AIGradingProposalResponse]:
        await self._authorize_submission(submission_id, actor)
        result = await self.db.execute(
            select(AIGradingSuggestion).where(AIGradingSuggestion.submission_id == submission_id)
            .order_by(AIGradingSuggestion.created_at.desc()).limit(1)
        )
        row = result.scalar_one_or_none()
        return self._response(row) if row else None

    async def generate(self, submission_id: uuid.UUID, actor: User) -> AIGradingProposalResponse:
        context = await self._authorize_submission(submission_id, actor, include_artifact_evidence=True)
        if context.rubric is None or not context.rubric.criteria:
            raise self._error(409, "E-AIGRADE-RUBRIC", "Bài tập chưa có rubric; vui lòng chấm thủ công.")
        if context.is_viva_required and context.viva is None:
            raise self._error(409, "E-AIGRADE-VIVA-UNSEALED", "Phiên Viva chưa hoàn tất/niêm phong; vui lòng chấm thủ công hoặc thử lại sau.")
        if not context.rubric.is_frozen or context.submission_rubric_version != context.rubric.version:
            raise self._error(409, "E-AIGRADE-RUBRIC-VERSION", "Rubric chưa được đóng băng hoặc không khớp phiên bản bài nộp.")
        sources = self._sources(context)
        rubric_payload = {
            "id": str(context.rubric.id), "version": context.rubric.version,
            "total_points": str(context.rubric.total_points),
            "criteria": [{"id": str(c.id), "title": c.title, "description": c.description,
                          "max_points": str(c.max_points), "rating_levels": c.rating_levels}
                         for c in context.rubric.criteria],
        }
        evidence_bytes = json.dumps({"rubric": rubric_payload, "evidence": sources}, ensure_ascii=False, sort_keys=True).encode("utf-8")
        digest = hashlib.sha256(evidence_bytes).hexdigest()
        base_grade_version = await self._current_grade_version(context)
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"ai-rubric:{submission_id}:{digest}", 0)
        )))
        existing = await self.db.scalar(select(AIGradingSuggestion).where(
            AIGradingSuggestion.submission_id == submission_id,
            AIGradingSuggestion.input_digest_sha256 == digest,
            AIGradingSuggestion.base_grade_version == base_grade_version,
            AIGradingSuggestion.status == "COMPLETED",
        ).order_by(AIGradingSuggestion.created_at.desc()).limit(1))
        if existing is not None:
            return self._response(existing)
        raw = await self.gateway.propose_rubric_scores(rubric=rubric_payload, evidence=sources) if sources else None
        if not isinstance(raw, dict) or not isinstance(raw.get('criteria'), list):
            raw = None
        proposals: List[Dict[str, Any]] = []
        scoreable_sources = {source["source_id"]: source["label"] for source in sources if source.get("scoring_allowed", True)}
        if not raw:
            proposals = [{
                "criterion_id": str(criterion.id), "title": criterion.title,
                "max_points": str(criterion.max_points), "suggested_score": None,
                "confidence": "LOW", "rationale": "AI không sẵn sàng hoặc không trả về kết quả có cấu trúc. Vui lòng chấm tiêu chí này thủ công.",
                "evidence_basis": [],
                "action": "HUMAN_REVIEW", "final_score": None,
            } for criterion in context.rubric.criteria]
        if raw:
            raw_by_id = {str(item.get("criterion_id")): item for item in raw["criteria"] if isinstance(item, dict)}
            for criterion in context.rubric.criteria:
                item = raw_by_id.get(str(criterion.id), {})
                basis_ids = item.get("evidence_sources", [])
                if not isinstance(basis_ids, list):
                    basis_ids = []
                basis = list(dict.fromkeys(
                    scoreable_sources[str(source_id)]
                    for source_id in basis_ids if str(source_id) in scoreable_sources
                ))
                rationale = str(item.get("rationale") or "").strip()[:2000]
                score = None
                try:
                    candidate = Decimal(str(item.get("suggested_score")))
                    if candidate.is_finite() and 0 <= candidate <= criterion.max_points and basis and rationale:
                        score = candidate.quantize(Decimal("0.01"))
                except (InvalidOperation, TypeError, ValueError):
                    pass
                proposals.append({
                    "criterion_id": str(criterion.id), "title": criterion.title,
                    "max_points": str(criterion.max_points), "suggested_score": None if score is None else str(score),
                    "confidence": str(item.get("confidence") or "LOW").upper() if str(item.get("confidence") or "LOW").upper() in {"LOW", "MEDIUM", "HIGH"} else "LOW",
                    "rationale": rationale,
                    "evidence_basis": basis,
                    "action": "PROPOSED" if score is not None else "HUMAN_REVIEW", "final_score": None,
                })
        if raw:
            criterion_ids = [str(item.get("criterion_id")) for item in raw["criteria"] if isinstance(item, dict)]
            expected_ids = {str(criterion.id) for criterion in context.rubric.criteria}
            invalid = len(criterion_ids) != len(expected_ids) or set(criterion_ids) != expected_ids
            if invalid or any(item["suggested_score"] is None for item in proposals):
                for item in proposals:
                    item.update(suggested_score=None, action="HUMAN_REVIEW", evidence_basis=[],
                                rationale="Kết quả không hợp lệ hoặc thiếu minh chứng. Vui lòng chấm thủ công.")
        valid_count = sum(1 for item in proposals if item["suggested_score"] is not None)
        evidence_status = "HUMAN_REVIEW"
        requested_status = (raw or {}).get("evidence_status")
        if valid_count and requested_status == "CONFLICTING":
            evidence_status = "CONFLICTING"
        elif valid_count == len(context.rubric.criteria) and requested_status == "SUFFICIENT":
            evidence_status = "SUFFICIENT"
        elif valid_count and requested_status == "INSUFFICIENT":
            evidence_status = "INSUFFICIENT"
        elif valid_count:
            evidence_status = "INSUFFICIENT"
        if not sources:
            evidence_status = "HUMAN_REVIEW"
        row = AIGradingSuggestion(
            submission_id=context.submission_id, assignment_id=context.assignment_id,
            course_id=context.course_id, student_id=context.student_id,
            submission_version=context.submission_version,
            rubric_id=context.rubric.id, rubric_version=context.rubric.version,
            evidence_status=evidence_status,
            status="COMPLETED" if valid_count else "HUMAN_REVIEW",
            overall_summary=(raw or {}).get("overall_summary") if valid_count else "Không có đủ minh chứng có thể kiểm chứng. Vui lòng chấm thủ công.",
            criteria_proposals=proposals, input_digest_sha256=digest,
            provider_model=getattr(self.gateway, "gemini_model", None),
            base_grade_version=base_grade_version,
            requested_by=actor.id, completed_at=datetime.now(timezone.utc),
        )
        self.db.add(row)
        await self.db.flush()
        await self.db.commit()
        await self.db.refresh(row)
        return self._response(row)

    async def decide(self, submission_id: uuid.UUID, criterion_id: uuid.UUID, action: str,
                     payload: CriterionDecisionRequest, actor: User) -> ProposalActionResponse:
        context = await self._authorize_submission(submission_id, actor)
        row = await self._latest_for_update(submission_id)
        if row is None:
            raise self._error(404, "E-AIGRADE-NOTFOUND", "Chưa có đề xuất AI cho bài nộp này.")
        if row.version != payload.expected_proposal_version:
            raise self._error(409, "E-AIGRADE-VERSION", "Đề xuất đã được cập nhật; tải lại trước khi thao tác.")
        self._assert_proposal_fresh(row, context)
        if await self._current_grade_version(context) != payload.expected_grade_version or row.base_grade_version != payload.expected_grade_version:
            raise self._error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã được cập nhật sau khi tạo đề xuất; tải lại và tạo đề xuất mới.")
        criteria = self._copy_criteria_proposals(row.criteria_proposals or [])
        item = next((x for x in criteria if x.get("criterion_id") == str(criterion_id)), None)
        if item is None:
            raise self._error(404, "E-AIGRADE-CRITERION", "Không tìm thấy tiêu chí trong đề xuất.")
        if action == "reject":
            item["action"] = "REJECTED"
            item["final_score"] = None
            official, grade_version = None, 0
        else:
            score = payload.score if payload.score is not None else item.get("suggested_score")
            if score is None:
                raise self._error(422, "E-AIGRADE-SCORE", "Tiêu chí không có điểm đề xuất hợp lệ; nhập điểm thủ công.")
            decimal_score = Decimal(str(score))
            max_points = Decimal(str(item["max_points"]))
            if decimal_score < 0 or decimal_score > max_points:
                raise self._error(422, "E-AIGRADE-SCORE", "Điểm nằm ngoài thang điểm của tiêu chí.")
            item["final_score"] = str(decimal_score.quantize(Decimal("0.01")))
            item["action"] = "ACCEPTED" if payload.score is None else "EDITED"
            official, grade_version = await self._sync_official_grade(context, criteria, actor, row.id, payload.expected_grade_version)
            row.base_grade_version = grade_version
        row.criteria_proposals = criteria
        row.version += 1
        await self.db.flush()
        await self.db.commit()
        await self.db.refresh(row)
        return ProposalActionResponse(proposal=self._response(row), official_score=official, grade_version=grade_version)

    async def _latest_for_update(self, submission_id: uuid.UUID) -> Optional[AIGradingSuggestion]:
        result = await self.db.execute(select(AIGradingSuggestion).where(
            AIGradingSuggestion.submission_id == submission_id,
        ).order_by(AIGradingSuggestion.created_at.desc()).limit(1).with_for_update())
        return result.scalar_one_or_none()

    def _assert_proposal_fresh(self, row: AIGradingSuggestion, context: Any) -> None:
        if row.submission_version != context.submission_version or (
            context.rubric is None or row.rubric_version != context.rubric.version
        ):
            raise self._error(409, "E-AIGRADE-STALE", "Bài nộp hoặc rubric đã đổi phiên bản; hãy tạo đề xuất mới.")

    async def _current_grade_version(self, context: Any) -> int:
        result = await self.db.execute(select(GradebookColumn.id).where(
            GradebookColumn.course_id == context.course_id,
            GradebookColumn.item_type == "ASSIGNMENT",
            GradebookColumn.item_id == context.assignment_id,
            GradebookColumn.is_active.is_(True),
        ))
        column_id = result.scalar_one_or_none()
        if column_id is None:
            return 0
        beneficiary_ids = tuple(getattr(context, "group_beneficiary_snapshot", ()) or ()) or (context.student_id,)
        versions_result = await self.db.execute(select(Grade.user_id, Grade.version).where(
            Grade.column_id == column_id, Grade.user_id.in_(beneficiary_ids),
        ))
        version_by_user = {row.user_id: int(row.version or 0) for row in versions_result}
        versions = {version_by_user.get(user_id, 0) for user_id in beneficiary_ids}
        if len(versions) > 1:
            raise self._error(409, "E-AIGRADE-GROUP-VERSION", "Điểm hiện tại của các thành viên trong nhóm không đồng bộ; cần xử lý thủ công trước khi áp dụng đề xuất nhóm.")
        return next(iter(versions), 0)

    async def preview_accept_all(self, submission_id: uuid.UUID, payload: BatchPreviewRequest,
                                 actor: User) -> BatchPreviewResponse:
        context = await self._authorize_submission(submission_id, actor)
        row = await self._latest_for_update(submission_id)
        if row is None or row.version != payload.expected_proposal_version:
            raise self._error(409, "E-AIGRADE-VERSION", "Đề xuất chưa có hoặc đã thay đổi; tải lại trước khi xem trước.")
        self._assert_proposal_fresh(row, context)
        column, grade = await self._grade_target(context)
        if (grade.version if grade else 0) != payload.expected_grade_version or row.base_grade_version != payload.expected_grade_version:
            raise self._error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã thay đổi; tải lại đề xuất trước khi xem trước.")
        criteria = self._copy_criteria_proposals(row.criteria_proposals or [])
        count = 0
        rubric_scores = self._scores_for_current_rubric(
            context, dict(grade.rubric_scores or {}) if grade else {},
        )
        for item in criteria:
            if item.get("suggested_score") is not None and item.get("evidence_basis") and item.get("rationale") and item.get("action") != "REJECTED":
                item["final_score"] = item["suggested_score"]
                item["action"] = "ACCEPTED"
                rubric_scores[item["criterion_id"]] = item["final_score"]
                count += 1
        if not count:
            raise self._error(409, "E-AIGRADE-NO-EVIDENCE", "Không có tiêu chí nào đủ nguồn bài nộp/Viva và lý do để áp dụng.")
        rubric_total = sum((Decimal(str(value)) for value in rubric_scores.values()), Decimal("0"))
        max_total = context.rubric.total_points if context.rubric else Decimal("0")
        scaled_score = (rubric_total / max_total * Decimal(str(column.max_points))) if max_total else Decimal("0")
        scaled_score = max(Decimal("0"), min(Decimal(str(column.max_points)), scaled_score))
        score = max(Decimal("0"), scaled_score - context.late_penalty).quantize(Decimal("0.01"))
        return BatchPreviewResponse(
            proposal_id=row.id, proposal_version=row.version, criteria_count=count,
            rubric_total=rubric_total, scaled_gradebook_score=scaled_score.quantize(Decimal("0.01")),
            late_penalty=context.late_penalty, final_score=score, grade_version=grade.version if grade else 0,
        )

    async def accept_all(self, submission_id: uuid.UUID, payload: BatchPreviewRequest,
                         actor: User) -> ProposalActionResponse:
        context = await self._authorize_submission(submission_id, actor)
        row = await self._latest_for_update(submission_id)
        if row is None or row.version != payload.expected_proposal_version:
            raise self._error(409, "E-AIGRADE-VERSION", "Đề xuất đã thay đổi sau khi xem trước.")
        self._assert_proposal_fresh(row, context)
        column, grade = await self._grade_target(context)
        if (grade.version if grade else 0) != payload.expected_grade_version or row.base_grade_version != payload.expected_grade_version:
            raise self._error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã thay đổi sau bước xem trước.")
        criteria = self._copy_criteria_proposals(row.criteria_proposals or [])
        accepted = 0
        for item in criteria:
            if item.get("suggested_score") is not None and item.get("evidence_basis") and item.get("rationale") and item.get("action") != "REJECTED":
                item["final_score"] = item["suggested_score"]
                item["action"] = "ACCEPTED"
                accepted += 1
        if accepted == 0:
            raise self._error(409, "E-AIGRADE-NO-EVIDENCE", "Không có tiêu chí nào đủ nguồn bài nộp/Viva và lý do để áp dụng.")
        official, grade_version = await self._sync_official_grade(context, criteria, actor, row.id, payload.expected_grade_version)
        row.base_grade_version = grade_version
        row.criteria_proposals = criteria
        row.version += 1
        await self.db.flush()
        await self.db.commit()
        await self.db.refresh(row)
        return ProposalActionResponse(proposal=self._response(row), official_score=official, grade_version=grade_version)

    async def _grade_target(self, context: Any):
        # Serialize with grade edits and finalization before taking row locks.
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{context.course_id}", 0)
        )))
        result = await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == context.course_id,
            GradebookColumn.item_type == "ASSIGNMENT",
            GradebookColumn.item_id == context.assignment_id,
            GradebookColumn.is_active.is_(True),
        ).with_for_update())
        column = result.scalar_one_or_none()
        if column is None:
            raise self._error(409, "E-AIGRADE-COLUMN", "Bài tập chưa được liên kết với cột sổ điểm đang hoạt động.")
        lock_result = await self.db.execute(select(CourseGradebookLock).where(
            CourseGradebookLock.course_id == context.course_id,
        ).with_for_update())
        lock = lock_result.scalar_one_or_none()
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise self._error(409, "E-GB-LOCKED", "Sổ điểm đã khóa; không thể cập nhật điểm.")
        grade_result = await self.db.execute(select(Grade).where(
            Grade.column_id == column.id, Grade.user_id == context.student_id,
        ).with_for_update())
        return column, grade_result.scalar_one_or_none()

    async def _sync_official_grade(self, context: Any, criteria: List[Dict[str, Any]],
                                   actor: User, proposal_id: uuid.UUID, expected_grade_version: int):
        column, primary_grade = await self._grade_target(context)
        if await self._current_grade_version(context) != expected_grade_version:
            raise self._error(409, "E-AIGRADE-GRADE-VERSION", "Điểm đã được cập nhật; tải lại trước khi áp dụng đề xuất.")
        rubric_scores = self._scores_for_current_rubric(
            context, dict(primary_grade.rubric_scores or {}) if primary_grade else {},
        )
        for item in criteria:
            if item.get("final_score") is not None and item.get("action") in {"ACCEPTED", "EDITED"}:
                rubric_scores[item["criterion_id"]] = float(item["final_score"])
        raw_total = sum((Decimal(str(value)) for value in rubric_scores.values()), Decimal("0"))
        rubric_total = context.rubric.total_points if context.rubric else Decimal("0")
        raw_total = max(Decimal("0"), min(rubric_total, raw_total))
        official = (raw_total / rubric_total * Decimal(str(column.max_points))) if rubric_total else Decimal("0")
        official = max(Decimal("0"), min(Decimal(str(column.max_points)), official - context.late_penalty)).quantize(Decimal("0.01"))
        beneficiary_ids = tuple(getattr(context, "group_beneficiary_snapshot", ()) or ()) or (context.student_id,)
        grade_result = await self.db.execute(select(Grade).where(
            Grade.column_id == column.id, Grade.user_id.in_(beneficiary_ids),
        ).with_for_update())
        grade_by_user = {grade.user_id: grade for grade in grade_result.scalars().all()}
        applied_versions: list[int] = []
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
            grade.graded_at = datetime.now(timezone.utc)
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
        await self.db.flush()
        return official, max(applied_versions, default=0)
