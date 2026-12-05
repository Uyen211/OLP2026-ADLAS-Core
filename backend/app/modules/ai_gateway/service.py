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

"""AI Gateway Service orchestrating Gemini Long-Context 2-Call Summarization and Viva Generation."""

import asyncio
from app.core.config import settings
import json
import logging
import time
from typing import Any, Dict, List, Optional, Tuple
import httpx
from app.modules.ai_gateway.client import call_gemini_raw, candidate_models
from app.modules.ai_gateway.prompts.rubric_prompt import build_rubric_proposal_prompt
from app.modules.ai_gateway.prompts.viva_prompt import (
    build_summarize_code_prompt,
    build_summarize_doc_prompt,
    build_viva_prompt,
    generate_deterministic_questions,
    normalize_questions,
)
from app.modules.ai_gateway.tutor_gateway import (
    _SOCRATIC_TIMEOUT_SECONDS,
    TutorGatewayMixin,
    _socratic_slots,
)
from app.modules.assessment.ingestion.document_summarizer import (
    MAX_SINGLE_CALL_WORDS,
    DocumentSummarizer,
)

logger = logging.getLogger(__name__)


class AIGatewayService(TutorGatewayMixin):
    """Gateway coordinating Gemini 2-Call pipeline (Summarize -> Viva Questions) with deterministic fallback."""

    _rubric_failures = 0
    _rubric_open_until = 0.0
    _RUBRIC_BREAKER_THRESHOLD = 3
    _RUBRIC_BREAKER_COOLDOWN_SECONDS = 60.0

    def __init__(self):
        self.provider = settings.AI_PROVIDER
        self.gemini_key = settings.GEMINI_API_KEY
        self.gemini_model = settings.GEMINI_MODEL
        self.last_generation_source: str = "deterministic_fallback"

    async def propose_rubric_scores(self, *, rubric: Dict[str, Any], evidence: List[Dict[str, str]]) -> Optional[Dict[str, Any]]:
        """Return a rubric proposal grounded in persisted submission/Viva evidence; never writes grades."""
        if time.monotonic() < type(self)._rubric_open_until:
            logger.warning("Rubric AI circuit breaker is open; returning human-review fallback")
            return None
        prompt = build_rubric_proposal_prompt(rubric, evidence)
        try:
            raw = await asyncio.wait_for(
                self._call_gemini_raw(prompt, response_mime_type="application/json", temperature=0.1),
                timeout=50.0,
            )
        except asyncio.TimeoutError:
            logger.warning("Timed out while evaluating rubric evidence")
            type(self)._record_rubric_failure()
            return None
        if not raw:
            type(self)._record_rubric_failure()
            return None
        try:
            parsed = json.loads(raw)
        except (TypeError, json.JSONDecodeError):
            logger.warning("Gemini rubric proposal returned invalid JSON")
            type(self)._record_rubric_failure()
            return None
        if not isinstance(parsed, dict) or not isinstance(parsed.get("criteria"), list):
            logger.warning("Gemini rubric proposal did not match the expected shape")
            type(self)._record_rubric_failure()
            return None
        type(self)._rubric_failures = 0
        type(self)._rubric_open_until = 0.0
        return parsed

    @classmethod
    def _record_rubric_failure(cls) -> None:
        cls._rubric_failures += 1
        if cls._rubric_failures >= cls._RUBRIC_BREAKER_THRESHOLD:
            cls._rubric_open_until = time.monotonic() + cls._RUBRIC_BREAKER_COOLDOWN_SECONDS
            logger.error("Rubric AI circuit breaker opened for %.0f seconds", cls._RUBRIC_BREAKER_COOLDOWN_SECONDS)

    def _candidate_models(self) -> List[str]:
        return candidate_models(self.gemini_model)

    async def _call_gemini_raw(
        self, prompt: str, response_mime_type: Optional[str] = None, temperature: float = 0.2,
    ) -> Optional[str]:
        return await call_gemini_raw(
            provider=self.provider, api_key=self.gemini_key, primary_model=self.gemini_model,
            prompt=prompt, response_mime_type=response_mime_type, temperature=temperature,
        )

    async def summarize_submission(
        self, digest_type: str, raw_content: str, project_title: str = "", assignment_title: str = "",
    ) -> Tuple[str, str]:
        """Gemini Call 1: Summarize full cleaned document or Repomix AST XML."""
        if not raw_content or not raw_content.strip():
            return ("Bài nộp không có nội dung văn bản hoặc mã nguồn đọc được.", "empty_fallback")
        title_hint = project_title.strip() or assignment_title.strip() or "Bài nộp đồ án"
        if digest_type == "CODE":
            res = await self._call_gemini_raw(build_summarize_code_prompt(raw_content, title_hint), temperature=0.2)
            return (res, "gemini_long_context") if res else (raw_content[:3000], "offline_excerpt")

        if len(raw_content.split()) <= MAX_SINGLE_CALL_WORDS:
            res = await self._call_gemini_raw(build_summarize_doc_prompt(raw_content, title_hint), temperature=0.2)
            if res:
                return (res, "gemini_long_context")
        else:
            chunks = DocumentSummarizer.split_large_text_by_paragraphs(raw_content, max_words=20000)
            part_summaries: List[str] = []
            for idx, chunk in enumerate(chunks, start=1):
                p_prompt = (
                    f"<document_part index=\"{idx}\" total=\"{len(chunks)}\">\n{chunk}\n</document_part>\n\n"
                    f"Hãy tóm tắt các nội dung chính, phương pháp, dữ liệu và kết quả trong phần {idx}/{len(chunks)} "
                    f"của tài liệu '{title_hint}' (tối đa 250 từ bằng tiếng Việt)."
                )
                part_res = await self._call_gemini_raw(p_prompt, temperature=0.2)
                if part_res:
                    part_summaries.append(part_res)
            if part_summaries:
                merged = "\n\n".join(part_summaries)
                reduce_prompt = (
                    f"<part_summaries>\n{merged}\n</part_summaries>\n\n"
                    f"Hãy hợp nhất các phần tóm tắt trên của '{title_hint}' thành một bản tóm tắt thống nhất "
                    "(350-500 từ tiếng Việt) gồm 4 mục: (1) Bài toán & Mục tiêu, (2) Phương pháp tác giả thực hiện, "
                    "(3) Dữ liệu & Thực nghiệm, (4) Kết quả & Hạn chế."
                )
                final_res = await self._call_gemini_raw(reduce_prompt, temperature=0.2)
                if final_res:
                    return (final_res, "gemini_long_context")
        return (DocumentSummarizer.build_offline_excerpt(raw_content, max_words=500), "offline_excerpt")

    async def generate_viva_questions(
        self,
        assignment_title: str,
        assignment_instructions: str,
        digest_type: str,
        digest_content: str,
        ai_disclosure: Dict[str, Any],
        question_count: int = 3,
        course_name: str = "",
        project_title: str = "",
        difficulty: str = "MEDIUM",
        member_variant: str = "",
        learning_objectives: Optional[List[Dict[str, Any]]] = None,
        weight_percent: Optional[float] = None,
    ) -> List[Dict[str, Any]]:
        """Gemini Call 2: Generate N adaptive Viva defense questions from the Call-1 summary."""
        prompt = self._build_viva_prompt(
            course_name=course_name, assignment_title=assignment_title, project_title=project_title,
            digest_type=digest_type, digest_content=digest_content, ai_disclosure=ai_disclosure,
            question_count=question_count, difficulty=difficulty, member_variant=member_variant,
            learning_objectives=learning_objectives, weight_percent=weight_percent,
        )
        for attempt in range(2):
            temp = 0.55 if (attempt == 0 and member_variant) else (0.3 if attempt == 0 else 0.15)
            raw_text = await self._call_gemini_raw(
                prompt, response_mime_type="application/json", temperature=temp,
            )
            if raw_text:
                cleaned = raw_text.strip()
                if cleaned.startswith("```json"):
                    cleaned = cleaned[7:]
                if cleaned.startswith("```"):
                    cleaned = cleaned[3:]
                if cleaned.endswith("```"):
                    cleaned = cleaned[:-3]
                try:
                    normalized = self._normalize_questions(json.loads(cleaned.strip()), question_count, difficulty)
                    if normalized:
                        self.last_generation_source = "gemini_live"
                        return normalized
                except Exception as exc:
                    logger.warning("Failed to parse Gemini Viva JSON (%s)", type(exc).__name__)
            if attempt == 0:
                prompt += "\n\nREPAIR THE OUTPUT: Your previous JSON did not satisfy the output contract. Return the same number of evidence-grounded questions in valid JSON. Keep every EASY question at most 25 whitespace-separated words (MEDIUM 45, HARD 70), and ask exactly one thing per question."

        self.last_generation_source = "deterministic_fallback"
        return self._generate_deterministic_questions(
            course_name=course_name, assignment_title=assignment_title, project_title=project_title,
            digest_type=digest_type, digest_content=digest_content,
            ai_disclosure=ai_disclosure, question_count=question_count,
        )

    def _build_viva_prompt(self, **kwargs: Any) -> str:
        return build_viva_prompt(**kwargs)

    @staticmethod
    def _normalize_questions(raw: Any, expected_count: int, difficulty: str = "MEDIUM") -> Optional[List[Dict[str, Any]]]:
        return normalize_questions(raw, expected_count, difficulty)

    def _generate_deterministic_questions(self, **kwargs: Any) -> List[Dict[str, Any]]:
        kwargs.pop("course_name", None)
        return generate_deterministic_questions(**kwargs)
