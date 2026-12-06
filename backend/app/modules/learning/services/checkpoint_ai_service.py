# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT
#
# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""AI-assisted grounded checkpoint generation service."""

from pathlib import Path
from typing import List, Optional
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.course.enums import BloomLevel, ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.exceptions import (
    LearningMaterialNotFoundException,
    SectionTooShortException,
)
from app.modules.learning.models import MaterialCheckpoint
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import (
    BatchCheckpointCreateRequest,
    BatchCheckpointCreateResponse,
    CheckpointInstructorResponse,
    CheckpointSuggestionItem,
    CheckpointSuggestionsResponse,
    GenerateCheckpointSuggestionsRequest,
    MaterialSectionsResponse,
    SectionItem,
    SuggestPageCheckpointRequest,
)
from app.modules.learning.section_extractor import SectionExtractor
from app.modules.learning.services.checkpoint_service import LearningCheckpointCoreMixin
from app.modules.learning.services.material_content_service import LearningMaterialService


PDF_SECTIONS_CACHE_VERSION = 1


class LearningCheckpointService(LearningCheckpointCoreMixin):
    """Manages interactive checkpoints and grounded AI checkpoint generation."""

    def __init__(self, db: AsyncSession, repo: Optional[LearningRepository] = None):
        self.db = db
        self.repo = repo or LearningRepository(db)
        self.course_service = CoursePublicService(db)

    @staticmethod
    def _normalize_text(text: str) -> str:
        return " ".join((text or "").lower().split())

    @classmethod
    def _verify_and_resolve_citation(
        cls,
        evidence_quote: str,
        claimed_page: int,
        claimed_para: int,
        section_paragraphs: list,
    ) -> Optional[tuple[int, int, str]]:
        norm_quote = cls._normalize_text(evidence_quote)
        if not norm_quote or len(norm_quote) < 10:
            return None

        for p in section_paragraphs:
            if p.page == claimed_page and p.paragraph == claimed_para and norm_quote in cls._normalize_text(p.text):
                return (p.page, p.paragraph, evidence_quote.strip())

        for p in section_paragraphs:
            if norm_quote in cls._normalize_text(p.text):
                return (p.page, p.paragraph, evidence_quote.strip())

        q_words = norm_quote.split()
        if len(q_words) >= 6:
            probe = " ".join(q_words[:6])
            for p in section_paragraphs:
                if probe in cls._normalize_text(p.text):
                    return (p.page, p.paragraph, evidence_quote.strip())
        return None

    async def get_material_sections(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> MaterialSectionsResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mat = await self._get_material_in_course(course_id, material_id)
        file_path = await LearningMaterialService(self.db, repo=self.repo).get_material_file_path(
            course_id=course_id,
            material_id=material_id,
            user_id=user_id,
            is_admin=is_admin,
        )
        extractor = SectionExtractor()
        doc = extractor.extract_document(file_path)

        is_pdf = Path(file_path).suffix.lower() == ".pdf"
        cached_sections = mat.sections_cache
        if is_pdf:
            cache = cached_sections if isinstance(cached_sections, dict) else {}
            cached_sections = (
                cache.get("sections") if cache.get("version") == PDF_SECTIONS_CACHE_VERSION else None
            )
        if isinstance(cached_sections, list) and cached_sections:
            return MaterialSectionsResponse(
                material_id=mat.id,
                total_pages=doc.total_pages,
                sections=[SectionItem(**s) for s in cached_sections],
            )

        raw_sections = await extractor.build_sections(doc, ai_gateway=AIGatewayService())
        mat.sections_cache = (
            {"version": PDF_SECTIONS_CACHE_VERSION, "sections": raw_sections} if is_pdf else raw_sections
        )
        await self.repo.update_material(mat)
        return MaterialSectionsResponse(
            material_id=mat.id,
            total_pages=doc.total_pages,
            sections=[SectionItem(**s) for s in raw_sections],
        )

    async def _resolve_lo_hint(self, course_id: uuid.UUID, lo_id: Optional[uuid.UUID]) -> str:
        if lo_id is None:
            return ""
        los = await self.course_service.get_learning_objectives(course_id)
        matching_lo = next((lo for lo in los if lo.id == lo_id), None)
        if not matching_lo:
            raise LearningMaterialNotFoundException("Chuẩn đầu ra không tồn tại trong môn học.")
        return f"{matching_lo.code}: {matching_lo.description}"

    async def generate_checkpoint_suggestions(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        payload: GenerateCheckpointSuggestionsRequest,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> CheckpointSuggestionsResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        await self._get_material_in_course(course_id, material_id)
        lo_hint = await self._resolve_lo_hint(course_id, payload.lo_id)

        sections_resp = await self.get_material_sections(
            course_id=course_id, material_id=material_id, user_id=user_id, is_admin=is_admin
        )
        selected_ids = set(payload.section_ids)
        selected_sections = [s for s in sections_resp.sections if s.section_id in selected_ids]
        if not selected_sections:
            raise SectionTooShortException("Không tìm thấy phân đoạn đã chọn.")
        file_path = await LearningMaterialService(self.db, repo=self.repo).get_material_file_path(
            course_id=course_id, material_id=material_id, user_id=user_id, is_admin=is_admin
        )
        doc = SectionExtractor().extract_document(file_path)
        page_ranges = [(s.start_page, s.end_page) for s in selected_sections]
        section_paragraphs = [
            p for p in doc.paragraphs if any(sp <= p.page <= ep for sp, ep in page_ranges)
        ]
        if sum(p.word_count for p in section_paragraphs) < 100:
            raise SectionTooShortException()

        indexed_context = "\n".join(f"[Trang {p.page}, Đoạn {p.paragraph}] {p.text}" for p in section_paragraphs)

        raw_items = await AIGatewayService().generate_grounded_checkpoints(
            indexed_context=indexed_context,
            bloom_level=payload.bloom_level.value,
            num_questions=payload.num_questions,
            lo_hint=lo_hint,
            bloom_distribution=payload.bloom_distribution,
        )

        suggestions: List[CheckpointSuggestionItem] = []
        for idx, item in enumerate(raw_items, start=1):
            q_text = str(item.get("question_text") or "").strip()
            options = item.get("options") or {}
            correct = str(item.get("correct_option") or "A").strip().upper()
            quote = str(item.get("evidence_quote") or "").strip()
            c_page = int(item.get("citation_page") or selected_sections[0].start_page)
            c_para = int(item.get("citation_paragraph") or 1)
            raw_bloom = str(item.get("bloom_level") or payload.bloom_level.value).strip().upper()
            try:
                item_bloom = BloomLevel(raw_bloom)
            except ValueError:
                item_bloom = payload.bloom_level

            if not q_text or not isinstance(options, dict) or len(options) < 4:
                continue
            verified = self._verify_and_resolve_citation(quote, c_page, c_para, section_paragraphs)
            if not verified:
                continue

            v_page, v_para, v_quote = verified
            suggestions.append(
                CheckpointSuggestionItem(
                    temp_id=f"temp-{idx}",
                    question_text=q_text,
                    options=options,
                    correct_option=correct,
                    bloom_level=item_bloom,
                    lo_id=payload.lo_id,
                    citation_page=v_page,
                    citation_paragraph=v_para,
                    citation=f"Trích từ Trang {v_page}, Đoạn {v_para}",
                    evidence_quote=v_quote,
                )
            )
        return CheckpointSuggestionsResponse(suggestions=suggestions)

    async def suggest_page_checkpoint(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        page_index: int,
        payload: SuggestPageCheckpointRequest,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> CheckpointSuggestionItem:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        await self._get_material_in_course(course_id, material_id)
        lo_hint = await self._resolve_lo_hint(course_id, payload.lo_id)

        file_path = await LearningMaterialService(self.db, repo=self.repo).get_material_file_path(
            course_id=course_id, material_id=material_id, user_id=user_id, is_admin=is_admin
        )
        doc = SectionExtractor().extract_document(file_path)
        page_paragraphs = [p for p in doc.paragraphs if p.page == page_index]
        total_words = sum(p.word_count for p in page_paragraphs)
        if total_words < 15:
            raise SectionTooShortException(
                f"Trang/Slide {page_index} quá ít nội dung văn bản ({total_words} từ) để AI gợi ý câu hỏi."
            )

        indexed_context = "\n".join(f"[Trang {p.page}, Đoạn {p.paragraph}] {p.text}" for p in page_paragraphs)
        raw_items = await AIGatewayService().generate_grounded_checkpoints(
            indexed_context=indexed_context,
            bloom_level=payload.bloom_level.value,
            num_questions=1,
            lo_hint=lo_hint,
        )
        for item in raw_items:
            q_text = str(item.get("question_text") or "").strip()
            options = item.get("options") or {}
            correct = str(item.get("correct_option") or "A").strip().upper()
            quote = str(item.get("evidence_quote") or "").strip()
            c_para = int(item.get("citation_paragraph") or 1)
            if not q_text or not isinstance(options, dict) or len(options) < 4:
                continue
            verified = self._verify_and_resolve_citation(quote, page_index, c_para, page_paragraphs)
            if verified:
                v_page, v_para, v_quote = verified
                return CheckpointSuggestionItem(
                    temp_id="page-suggest-1",
                    question_text=q_text,
                    options=options,
                    correct_option=correct,
                    bloom_level=payload.bloom_level,
                    lo_id=payload.lo_id,
                    citation_page=v_page,
                    citation_paragraph=v_para,
                    citation=f"Trích từ Trang {v_page}, Đoạn {v_para}",
                    evidence_quote=v_quote,
                )

        raise SectionTooShortException(
            "AI chưa tạo được câu hỏi có bằng chứng trích dẫn khớp hoàn toàn cho trang này. Vui lòng thử lại."
        )

    async def batch_create_checkpoints(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        payload: BatchCheckpointCreateRequest,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> BatchCheckpointCreateResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        await self._get_material_in_course(course_id, material_id)
        valid_lo_ids = {lo.id for lo in await self.course_service.get_learning_objectives(course_id)}

        created: List[CheckpointInstructorResponse] = []
        for item in payload.checkpoints:
            if item.lo_id is not None and item.lo_id not in valid_lo_ids:
                raise LearningMaterialNotFoundException("Chuẩn đầu ra không tồn tại trong môn học.")
            chk = MaterialCheckpoint(
                material_id=material_id,
                lo_id=item.lo_id,
                stop_time_seconds=item.stop_time_seconds,
                section_index=item.section_index,
                question_text=item.question_text.strip(),
                question_type=item.question_type,
                options=item.options,
                correct_option=item.correct_option.strip().upper(),
                expected_concept=item.expected_concept,
                bloom_level=item.bloom_level.value if item.bloom_level else None,
                source_citation=item.source_citation,
                is_blocking=item.is_blocking,
                time_limit_seconds=item.time_limit_seconds,
                rewind_seconds=item.rewind_seconds,
            )
            saved = await self.repo.create_checkpoint(chk)
            created.append(CheckpointInstructorResponse.model_validate(saved))

        return BatchCheckpointCreateResponse(created_count=len(created), checkpoints=created)
