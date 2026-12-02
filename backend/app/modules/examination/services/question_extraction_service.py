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
from app.modules.examination.exceptions import ExaminationNotFoundException, ExaminationValidationException
from app.modules.examination.extractor_service import QuestionExtractorService
from app.modules.examination.models import Question
from app.modules.examination.schemas import (
    ExtractionBatchSaveRequest, ExtractionPreviewResponse, QuestionResponse,
)
from app.modules.examination.services.helpers import _serialize_options, _to_question_response
from app.modules.system.models import User

class QuestionExtractionMixin:
    # ------------------------------------------------------------------
    # 1-Click Extraction & Batch Save (TV3 Feature)
    # ------------------------------------------------------------------
    async def preview_extract_from_text(
        self,
        text: str,
        filename: str = "document.txt",
        course_id: Optional[uuid.UUID] = None,
        actor: Optional[User] = None,
    ) -> ExtractionPreviewResponse:
        if course_id is not None and actor is not None:
            await self._assert_instructor(course_id, actor)
        return await QuestionExtractorService().extract_from_text_ai(text, filename=filename)

    async def preview_extract_from_bytes(
        self,
        content_bytes: bytes,
        filename: str,
        course_id: Optional[uuid.UUID] = None,
        actor: Optional[User] = None,
    ) -> ExtractionPreviewResponse:
        if course_id is not None and actor is not None:
            await self._assert_instructor(course_id, actor)
        max_bytes = 25 * 1024 * 1024
        if len(content_bytes) > max_bytes:
            raise ExaminationValidationException(
                detail="Tep tai len vuot qua gioi han toi da 25 MB (E-7).",
                field="file",
            )
        lower_name = filename.lower()
        if lower_name.endswith(".doc"):
            raise ExaminationValidationException(
                detail="Khong ho tro dinh dang .doc cu. Vui long chuyen sang .docx, .pdf hoac .txt.",
                field="file",
            )
        service = QuestionExtractorService()
        if lower_name.endswith(".docx"):
            return await service.extract_from_docx_bytes_ai(content_bytes, filename=filename)
        elif lower_name.endswith(".pdf"):
            return await service.extract_from_pdf_bytes_ai(content_bytes, filename=filename)
        else:
            return await service.extract_from_text_ai(content_bytes.decode("utf-8", errors="ignore"), filename=filename)

    async def batch_save_extracted_questions(
        self,
        course_id: uuid.UUID,
        payload: ExtractionBatchSaveRequest,
        actor: User,
    ) -> List[QuestionResponse]:
        await self._assert_instructor(course_id, actor)
        bank = await self.repo.get_question_bank_by_id(payload.bank_id)
        if bank is None or bank.course_id != course_id:
            raise ExaminationNotFoundException("Danh muc ngan hang cau hoi khong thuoc mon hoc nay.")

        now = datetime.now(timezone.utc)
        created_questions: List[Question] = []
        for draft in payload.questions:
            raw_type = (draft.question_type or "SINGLE_CHOICE").upper()
            db_type = "ESSAY" if raw_type == "ESSAY" else ("MULTI_SELECT" if raw_type == "MULTI_CHOICE" else "MULTIPLE_CHOICE")
            serialized_options = _serialize_options(draft.options) if db_type != "ESSAY" else []
            bloom = (draft.bloom_level or "UNDERSTAND").upper()
            if bloom not in ("REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"):
                bloom = "UNDERSTAND"

            q = Question(
                bank_id=payload.bank_id,
                folder_id=payload.folder_id,
                bloom_level=bloom,
                difficulty=draft.difficulty,
                source_ref="1-Click Extract AI",
                question_text=draft.prompt,
                question_type=db_type,
                default_points=Decimal("1.00"),
                options=serialized_options,
                explanation=draft.explanation or draft.sample_answer,
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            await self.repo.create_question(q)
            created_questions.append(q)

        return [_to_question_response(q) for q in created_questions]
