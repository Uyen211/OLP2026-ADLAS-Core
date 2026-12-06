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

"""AI Rubric proposal generation, evidence collection, and query service."""

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import json
import uuid
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ai_gateway.service import AIGatewayService
from app.modules.assessment.public_api import AssessmentPublicService
from app.modules.course.models import LearningObjective
from app.modules.gradebook.models import AIGradingSuggestion, Grade, GradebookColumn
from app.modules.gradebook.schemas.ai_proposal import AIGradingProposalResponse, CriterionProposal, MemberScoreProposal
from app.modules.gradebook.services.ai_evidence_formatter import extract_multi_aspect_fields, format_repo_audit_evidence
from app.modules.gradebook.service import GradebookService
from app.modules.system.models import User


class AIProposalService:
    """Generates and retrieves evidence-grounded AI rubric score proposals."""

    def __init__(self, db: AsyncSession, gateway: Optional[AIGatewayService] = None):
        self.db = db
        self.assessment = AssessmentPublicService(db)
        self.gateway = gateway or AIGatewayService()

    @staticmethod
    def error(code: int, reason: str, message: str) -> HTTPException:
        return HTTPException(status_code=code, detail={"code": reason, "message": message})

    @staticmethod
    def build_sources(context: Any) -> List[Dict[str, str]]:
        sources: List[Dict[str, str]] = []
        if context.digest_summary and context.digest_summary.strip():
            sources.append({
                "source_id": "submission:saved-summary",
                "label": f"Tóm tắt AI đã lưu · v{context.submission_version}",
                "text": context.digest_summary.strip()[:20_000],
            })
        if context.submission_evidence and context.submission_evidence.strip():
            sources.append({
                "source_id": "submission:artifact",
                "label": context.submission_evidence_label or f"Artifact đã lưu · v{context.submission_version}",
                "text": context.submission_evidence.strip()[:40_000],
            })
        if getattr(context, "repo_audit_data", None):
            audit_text = format_repo_audit_evidence(context.repo_audit_data)
            if audit_text.strip():
                sources.append({
                    "source_id": "submission:repo-audit",
                    "label": "Kiểm tra quy định Repo & Commit",
                    "text": audit_text[:15_000],
                })
        if context.viva:
            answers = context.viva.questions_answers.get("answers", {})
            questions = context.viva.questions_answers.get("questions", [])
            question_by_id = {str(q.get("id")): q for q in questions if isinstance(q, dict)}
            remaining = 25_000
            for answer_id, answer in answers.items():
                if not isinstance(answer, dict) or not str(answer.get("answer_text") or "").strip():
                    continue
                if remaining <= 0:
                    break
                question = question_by_id.get(str(answer_id), {})
                index = question.get("question_index", answer_id)
                q_txt = str(question.get("question_text") or "").strip()
                answer_text = str(answer.get("answer_text"))[:min(6000, remaining)]
                combined = f"Câu hỏi: {q_txt}\nTrả lời: {answer_text}" if q_txt else answer_text
                remaining -= len(combined)
                sources.append({"source_id": f"viva:{answer_id}", "label": f"Viva câu {index}", "text": combined})
            for index, violation in enumerate(context.viva.violation_logs):
                sources.append({
                    "source_id": f"viva:log:{index}", "label": "Nhật ký Viva",
                    "text": json.dumps(violation, ensure_ascii=False)[:1000], "scoring_allowed": False,
                })
        return sources

    @staticmethod
    def to_response(row: AIGradingSuggestion) -> AIGradingProposalResponse:
        criteria = [CriterionProposal.model_validate(item) for item in (row.criteria_proposals or [])]
        member_proposals = [
            MemberScoreProposal.model_validate(item)
            for item in (getattr(row, "member_proposals", None) or [])
        ]
        return AIGradingProposalResponse(
            id=row.id, submission_id=row.submission_id, evidence_status=row.evidence_status,
            status=row.status, overall_summary=row.overall_summary, criteria=criteria,
            member_proposals=member_proposals,
            version=row.version, base_grade_version=row.base_grade_version, created_at=row.created_at,
            prompt_version=row.prompt_version, provider_model=row.provider_model,
            input_digest_sha256=row.input_digest_sha256,
        )

    async def authorize_submission(self, submission_id: uuid.UUID, actor: User, *, include_artifact_evidence: bool = False):
        context = await self.assessment.get_submission_grading_context(
            submission_id, include_artifact_evidence=include_artifact_evidence,
        )
        await GradebookService(self.db)._assert_instructor(context.course_id, actor)
        return context

    async def current_grade_version(self, context: Any) -> int:
        item_ids = [cid for cid in (getattr(context, "milestone_id", None), context.assignment_id) if cid is not None]
        cols = (await self.db.execute(select(GradebookColumn.id, GradebookColumn.item_id).where(
            GradebookColumn.course_id == context.course_id,
            GradebookColumn.item_type == "ASSIGNMENT",
            GradebookColumn.item_id.in_(item_ids),
            GradebookColumn.is_active.is_(True),
        ))).all()
        column_id = next((c.id for c in cols if c.item_id == getattr(context, "milestone_id", None)), cols[0].id if cols else None)
        if column_id is None:
            return 0
        beneficiary_ids = tuple(getattr(context, "group_beneficiary_snapshot", ()) or ()) or (context.student_id,)
        versions_result = await self.db.execute(select(Grade.user_id, Grade.version).where(
            Grade.column_id == column_id, Grade.user_id.in_(beneficiary_ids),
        ))
        version_by_user = {row.user_id: int(row.version or 0) for row in versions_result}
        versions = {version_by_user.get(user_id, 0) for user_id in beneficiary_ids}
        if len(versions) > 1:
            raise self.error(409, "E-AIGRADE-GROUP-VERSION", "Điểm hiện tại của các thành viên trong nhóm không đồng bộ; cần xử lý thủ công trước khi áp dụng đề xuất nhóm.")
        return next(iter(versions), 0)

    async def _load_lo_map(self, criteria: List[Any]) -> Dict[str, LearningObjective]:
        lo_ids = [getattr(c, "lo_id", None) for c in criteria if getattr(c, "lo_id", None)]
        if not lo_ids:
            return {}
        rows = await self.db.execute(select(LearningObjective).where(LearningObjective.id.in_(lo_ids)))
        return {str(lo.id): lo for lo in rows.scalars().all()}

    async def get_latest(self, submission_id: uuid.UUID, actor: User) -> Optional[AIGradingProposalResponse]:
        await self.authorize_submission(submission_id, actor)
        row = await self.db.scalar(
            select(AIGradingSuggestion)
            .where(AIGradingSuggestion.submission_id == submission_id)
            .order_by(AIGradingSuggestion.created_at.desc())
            .limit(1)
        )
        return self.to_response(row) if row else None

    async def generate(self, submission_id: uuid.UUID, actor: User) -> AIGradingProposalResponse:
        from types import SimpleNamespace
        from app.modules.assessment.models import Assignment, VivaMemberSession
        context = await self.authorize_submission(submission_id, actor, include_artifact_evidence=True)
        if context.is_viva_required and context.viva is None:
            raise self.error(409, "E-AIGRADE-VIVA-UNSEALED", "Phiên Viva chưa hoàn tất/niêm phong; vui lòng chấm thủ công hoặc thử lại sau.")

        using_rubric = bool(context.rubric is not None and context.rubric.criteria)
        if using_rubric and (not context.rubric.is_frozen or context.submission_rubric_version != context.rubric.version):
            raise self.error(409, "E-AIGRADE-RUBRIC-VERSION", "Rubric chưa được đóng băng hoặc không khớp phiên bản bài nộp.")

        sources = self.build_sources(context)
        beneficiary_ids = list(getattr(context, "group_beneficiary_snapshot", ()) or ())
        group_members_payload: List[Dict[str, str]] = []
        if beneficiary_ids:
            u_rows = (
                await self.db.execute(select(User).where(User.id.in_(beneficiary_ids)))
            ).scalars().all()
            user_name_map = {str(u.id): u.full_name for u in u_rows}
            group_members_payload = [
                {"student_id": str(sid), "student_name": user_name_map.get(str(sid), "Thành viên")}
                for sid in beneficiary_ids
            ]
            member_viva_rows = (
                await self.db.execute(
                    select(VivaMemberSession).where(VivaMemberSession.submission_id == submission_id)
                )
            ).scalars().all()
            for mv in member_viva_rows:
                sname = user_name_map.get(str(mv.student_id), "Thành viên")
                qa = mv.questions_answers or {}
                answers = qa.get("answers", {}) if isinstance(qa, dict) else {}
                questions = qa.get("questions", []) if isinstance(qa, dict) else []
                q_by_id = {str(q.get("id")): q for q in questions if isinstance(q, dict)}
                for aid, ans in answers.items():
                    if not isinstance(ans, dict) or not str(ans.get("answer_text") or "").strip():
                        continue
                    q_obj = q_by_id.get(str(aid), {})
                    q_idx = q_obj.get("question_index", aid)
                    q_txt = str(q_obj.get("question_text") or "").strip()
                    a_txt = str(ans.get("answer_text") or "").strip()[:3000]
                    sources.append({
                        "source_id": f"viva:member:{mv.student_id}:{aid}",
                        "label": f"Viva {sname} · Câu {q_idx}",
                        "text": f"Câu hỏi: {q_txt}\nTrả lời ({sname}): {a_txt}" if q_txt else a_txt,
                    })
        assignment_row = await self.db.get(Assignment, context.assignment_id)
        assignment_weight = float(assignment_row.weight_percent) if assignment_row and assignment_row.weight_percent is not None else None

        if using_rubric:
            active_criteria = list(context.rubric.criteria)
            lo_map = await self._load_lo_map(active_criteria)
        else:
            lo_rows = (
                await self.db.execute(
                    select(LearningObjective)
                    .where(LearningObjective.course_id == context.course_id)
                    .order_by(LearningObjective.order_index.asc(), LearningObjective.code.asc())
                )
            ).scalars().all()
            if not lo_rows:
                raise self.error(409, "E-AIGRADE-LO", "Môn học chưa có Chuẩn đầu ra (LO) để AI đối chiếu; vui lòng thiết lập LO hoặc chấm thủ công.")
            count = len(lo_rows)
            base_pts = (Decimal("10.0") / Decimal(count)).quantize(Decimal("0.1"))
            active_criteria = [
                SimpleNamespace(
                    id=lo.id,
                    title=f"{lo.code} ({lo.bloom_level})",
                    description=lo.description,
                    max_points=(Decimal("10.0") - base_pts * (count - 1)) if idx == count - 1 else base_pts,
                    rating_levels=[],
                    competency_code=lo.bloom_level,
                    lo_id=lo.id,
                )
                for idx, lo in enumerate(lo_rows)
            ]
            lo_map = {str(lo.id): lo for lo in lo_rows}

        criteria_payload = []
        for c in active_criteria:
            c_dict: Dict[str, Any] = {
                "id": str(c.id), "title": c.title, "description": c.description,
                "max_points": str(c.max_points), "rating_levels": c.rating_levels,
            }
            if assignment_weight is not None:
                c_dict["assignment_weight_percent"] = assignment_weight
            if getattr(c, "competency_code", None):
                c_dict["competency_code"] = c.competency_code
            lo = lo_map.get(str(getattr(c, "lo_id", "") or ""))
            if lo is not None:
                c_dict["lo_id"] = str(lo.id)
                c_dict["lo_code"] = lo.code
                c_dict["lo_description"] = lo.description
                c_dict["bloom_level"] = lo.bloom_level
            criteria_payload.append(c_dict)
        rubric_payload = {
            "id": str(context.rubric.id) if using_rubric else f"lo-{context.assignment_id}",
            "assignment_title": getattr(context, "assignment_title", ""),
            "assignment_instructions": str(getattr(context, "assignment_instructions", "") or "")[:2000],
            "version": context.rubric.version if using_rubric else 1,
            "total_points": str(context.rubric.total_points) if using_rubric else "10.0",
            "assignment_weight_percent": assignment_weight,
            "criteria": criteria_payload,
        }
        if group_members_payload:
            rubric_payload["group_members"] = group_members_payload
            rubric_payload["group_evaluation_instruction"] = (
                "Day la bai tap nhom. Hay danh gia rieng tung thanh vien dua tren cau hoi/tra loi Viva cua tung nguoi trong `member_proposals` va `overall_summary`."
            )
        evidence_bytes = json.dumps({"rubric": rubric_payload, "evidence": sources}, ensure_ascii=False, sort_keys=True).encode("utf-8")
        digest = hashlib.sha256(evidence_bytes).hexdigest()
        base_grade_version = await self.current_grade_version(context)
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
            return self.to_response(existing)
        raw = await self.gateway.propose_rubric_scores(rubric=rubric_payload, evidence=sources) if sources else None
        if not isinstance(raw, dict) or not isinstance(raw.get("criteria"), list):
            raw = None
        proposals = self._build_criterion_proposals(active_criteria, sources, raw)
        member_proposals = self._build_member_proposals(
            group_members_payload,
            raw,
            Decimal(str(assignment_row.max_points if assignment_row and assignment_row.max_points else "10.0")),
            proposals=proposals,
        )
        valid_count = sum(1 for item in proposals if item["suggested_score"] is not None)
        evidence_status = self._resolve_evidence_status(raw, sources, valid_count, len(active_criteria))
        row = AIGradingSuggestion(
            submission_id=context.submission_id, assignment_id=context.assignment_id,
            course_id=context.course_id, student_id=context.student_id,
            submission_version=context.submission_version,
            rubric_id=context.rubric.id if using_rubric else None,
            rubric_version=context.rubric.version if using_rubric else None,
            evidence_status=evidence_status,
            status="COMPLETED" if (valid_count or (raw and raw.get("overall_summary"))) else "HUMAN_REVIEW",
            overall_summary=(raw or {}).get("overall_summary") or (
                "Không có đủ minh chứng có thể kiểm chứng. Vui lòng chấm thủ công." if not valid_count else None
            ),
            criteria_proposals=proposals, member_proposals=member_proposals, input_digest_sha256=digest,
            provider_model=getattr(self.gateway, "gemini_model", None),
            base_grade_version=base_grade_version,
            requested_by=actor.id, completed_at=datetime.now(timezone.utc),
        )
        self.db.add(row)
        await self.db.flush()
        await self.db.commit()
        await self.db.refresh(row)
        return self.to_response(row)

    @staticmethod
    def _build_criterion_proposals(criteria: List[Any], sources: List[Dict[str, str]], raw: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
        scoreable = {s["source_id"]: s["label"] for s in sources if s.get("scoring_allowed", True)}
        if not raw:
            return [{
                "criterion_id": str(c.id), "title": c.title, "max_points": str(c.max_points),
                "suggested_score": None, "confidence": "LOW",
                "rationale": "AI không sẵn sàng hoặc không trả về kết quả có cấu trúc. Vui lòng chấm tiêu chí này thủ công.",
                "evidence_basis": [], "action": "HUMAN_REVIEW", "final_score": None,
            } for c in criteria]
        raw_by_id = {str(item.get("criterion_id")): item for item in raw["criteria"] if isinstance(item, dict)}
        proposals: List[Dict[str, Any]] = []
        for criterion in criteria:
            item = raw_by_id.get(str(criterion.id), {})
            basis_ids = item.get("evidence_sources", []) if isinstance(item.get("evidence_sources"), list) else []
            basis = list(dict.fromkeys(scoreable[str(sid)] for sid in basis_ids if str(sid) in scoreable))
            rationale = str(item.get("rationale") or "").strip()[:2000]
            score = None
            try:
                candidate = Decimal(str(item.get("suggested_score")))
                if candidate.is_finite() and 0 <= candidate <= criterion.max_points and basis and rationale:
                    score = candidate.quantize(Decimal("0.01"))
            except (InvalidOperation, TypeError, ValueError):
                pass
            conf = str(item.get("confidence") or "LOW").upper()
            extra = extract_multi_aspect_fields(item, set(scoreable.keys()))
            proposals.append({
                "criterion_id": str(criterion.id), "title": criterion.title,
                "max_points": str(criterion.max_points),
                "suggested_score": None if score is None else str(score),
                "confidence": conf if conf in {"LOW", "MEDIUM", "HIGH"} else "LOW",
                **extra,
                "rationale": rationale if score is not None else (rationale or "Tiêu chí thiếu minh chứng hoặc điểm đề xuất hợp lệ. Vui lòng chấm thủ công."),
                "evidence_basis": basis if score is not None else [],
                "action": "PROPOSED" if score is not None else "HUMAN_REVIEW",
                "final_score": None,
            })
        return proposals

    @staticmethod
    def _build_member_proposals(
        group_members: List[Dict[str, str]],
        raw: Optional[Dict[str, Any]],
        max_points: Decimal,
        proposals: Optional[List[Dict[str, Any]]] = None,
    ) -> List[Dict[str, Any]]:
        if not group_members or not raw or not isinstance(raw.get("member_proposals"), list):
            return []
        by_id = {
            str(item.get("student_id")): item
            for item in raw["member_proposals"]
            if isinstance(item, dict) and item.get("student_id")
        }
        result: List[Dict[str, Any]] = []
        for m in group_members:
            sid = m["student_id"]
            item = by_id.get(sid, {})
            score = None
            raw_rationale = str(item.get("rationale") or "").strip()
            try:
                candidate = Decimal(str(item.get("suggested_score")))
                if candidate.is_finite() and 0 <= candidate <= max_points:
                    score = candidate.quantize(Decimal("0.01"))
            except (InvalidOperation, TypeError, ValueError):
                pass
            result.append({
                "student_id": sid,
                "student_name": m["student_name"],
                "suggested_score": None if score is None else str(score),
                "commit_contribution": str(item.get("commit_contribution") or "").strip()[:400] or None,
                "viva_performance": str(item.get("viva_performance") or "").strip()[:400] or None,
                "rationale": raw_rationale[:1000],
            })
        return result

    @staticmethod
    def _resolve_evidence_status(raw: Optional[Dict[str, Any]], sources: List[Dict[str, str]], valid_count: int, total_criteria: int) -> str:
        requested = (raw or {}).get("evidence_status")
        if requested == "CONFLICTING" and sources:
            return "CONFLICTING"
        if not sources or not valid_count:
            return "HUMAN_REVIEW"
        if valid_count == total_criteria and requested == "SUFFICIENT":
            return "SUFFICIENT"
        return "INSUFFICIENT"
