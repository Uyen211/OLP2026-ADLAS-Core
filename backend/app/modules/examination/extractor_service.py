# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""AI-powered 1-Click question extraction service with Chunking Overlap & Post-processing Deduplication."""

import io
import json
import logging
import re
from typing import Dict, List, Optional
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.examination.exceptions import QuestionExtractionFailedException
from app.modules.examination.schemas import (
    ExtractedQuestionDraft,
    ExtractionPreviewResponse,
    QuestionOptionSchema,
)

logger = logging.getLogger(__name__)

DEFAULT_CHUNK_SIZE = 7500
DEFAULT_OVERLAP_CHARS = 750


def chunk_text_with_overlap(
    text: str,
    max_chars: int = DEFAULT_CHUNK_SIZE,
    overlap_chars: int = DEFAULT_OVERLAP_CHARS,
) -> List[str]:
    """Split long document text into overlapping chunks aligned to line boundaries."""
    cleaned = text.strip()
    if not cleaned:
        return []
    if len(cleaned) <= max_chars:
        return [cleaned]

    chunks: List[str] = []
    start = 0
    total_len = len(cleaned)

    while start < total_len:
        end = min(start + max_chars, total_len)
        if end < total_len:
            # Prefer splitting on paragraph or line boundary near the end
            split_pos = cleaned.rfind("\n\n", start + max_chars // 2, end)
            if split_pos == -1:
                split_pos = cleaned.rfind("\n", start + max_chars // 2, end)
            if split_pos != -1:
                end = split_pos + 1

        chunk = cleaned[start:end].strip()
        if chunk:
            chunks.append(chunk)

        if end >= total_len:
            break

        next_start = max(start + 1, end - overlap_chars)
        # Align next_start backward to start of a line so we don't slice mid-word
        line_start = cleaned.rfind("\n", start, next_start)
        if line_start != -1 and line_start > start:
            next_start = line_start + 1
        start = next_start

    return chunks


def _normalize_prompt_for_dedup(prompt: str) -> str:
    """Normalize prompt text to detect duplicate questions across overlap regions."""
    s = prompt.strip().lower()
    s = re.sub(r"^(?:câu|cau|question|bài|bai)\s*\d+[\s.:\-)*]+", "", s)
    s = re.sub(r"[^\w\s]", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _deduplicate_drafts(drafts: List[ExtractedQuestionDraft]) -> List[ExtractedQuestionDraft]:
    """Deduplicate questions extracted from overlapping chunks, keeping the richest version."""
    by_key: Dict[str, ExtractedQuestionDraft] = {}
    ordered_keys: List[str] = []

    for item in drafts:
        key = _normalize_prompt_for_dedup(item.prompt)
        if not key or len(key) < 4:
            continue

        if key not in by_key:
            by_key[key] = item
            ordered_keys.append(key)
        else:
            existing = by_key[key]
            existing_score = (
                len(existing.options) * 2
                + len(existing.correct_keys) * 2
                + (1 if existing.explanation else 0)
                + (1 if existing.sample_answer else 0)
            )
            new_score = (
                len(item.options) * 2
                + len(item.correct_keys) * 2
                + (1 if item.explanation else 0)
                + (1 if item.sample_answer else 0)
            )
            if new_score > existing_score:
                by_key[key] = item

    return [by_key[k] for k in ordered_keys]


class QuestionExtractorService:
    """Parses text, DOCX and PDF documents into draft question structures via Gemini AI with regex fallback."""

    QUESTION_HEADER_PATTERN = re.compile(
        r"^\s*(?:câu|cau|question|bài|bai)\s*(\d+)[\s.:\-]+",
        re.IGNORECASE | re.MULTILINE,
    )
    OPTION_PATTERN = re.compile(
        r"^\s*([*]?)([A-Ha-h])[\s.):\-]+(.*)$",
        re.MULTILINE,
    )
    ANSWER_PATTERN = re.compile(
        r"(?:đáp án|dap an|answer|correct answer)[\s.:\-]+([A-Ha-h,\s]+)",
        re.IGNORECASE,
    )
    EXPLANATION_PATTERN = re.compile(
        r"(?:giải thích|giai thich|lời giải|loi giai|explanation)[\s.:\-]+(.*)",
        re.IGNORECASE,
    )

    async def extract_from_text_ai(self, text: str, filename: str = "document.txt") -> ExtractionPreviewResponse:
        """Extract questions using Gemini API with overlapping chunks and post-processing deduplication."""
        cleaned_text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
        if not cleaned_text:
            raise QuestionExtractionFailedException("Noi dung tai lieu trong, khong co van ban de boc tach.")

        chunks = chunk_text_with_overlap(cleaned_text)
        ai_gateway = AIGatewayService()
        all_drafts: List[ExtractedQuestionDraft] = []
        used_gemini = False

        for idx, chunk in enumerate(chunks):
            prompt = self._build_gemini_prompt(chunk, idx + 1, len(chunks))
            raw_json = await ai_gateway._call_gemini_raw(
                prompt=prompt,
                response_mime_type="application/json",
                temperature=0.15,
            )
            if raw_json:
                parsed = self._parse_gemini_json(raw_json)
                if parsed:
                    used_gemini = True
                    all_drafts.extend(parsed)

        deduped = _deduplicate_drafts(all_drafts)
        if deduped and used_gemini:
            return ExtractionPreviewResponse(
                filename=filename,
                total_extracted=len(deduped),
                extraction_mode="gemini_ai",
                questions=deduped,
            )

        logger.warning("Gemini extraction unavailable or returned empty; falling back to deterministic regex parser.")
        return self.extract_from_text(cleaned_text, filename=filename)

    async def extract_from_docx_bytes_ai(self, content_bytes: bytes, filename: str = "exam.docx") -> ExtractionPreviewResponse:
        text = self._read_docx_text(content_bytes)
        return await self.extract_from_text_ai(text, filename=filename)

    async def extract_from_pdf_bytes_ai(self, content_bytes: bytes, filename: str = "exam.pdf") -> ExtractionPreviewResponse:
        text = self._read_pdf_text(content_bytes)
        return await self.extract_from_text_ai(text, filename=filename)

    def _build_gemini_prompt(self, chunk: str, chunk_index: int, total_chunks: int) -> str:
        return (
            "You are an expert academic psychometrician and examination bank editor.\n"
            f"Analyze the document text excerpt below (Part {chunk_index}/{total_chunks}) and extract ALL examination questions contained within it.\n\n"
            "STRICT GUIDELINES:\n"
            "1. Language Preservation: Preserve the exact original language of the questions, answer options, and explanations as written in the document (do NOT translate between Vietnamese and English). Preserve technical terminology, mathematical notation, and code snippets faithfully.\n"
            "2. Supported Question Types (`question_type`):\n"
            "   - `SINGLE_CHOICE`: Single-choice multiple choice question (2 to 10 choices labeled A, B, C, D, E, F...). Set `correct_key` to the single correct letter (e.g. \"A\") and `correct_keys` to an array with that letter [\"A\"].\n"
            "   - `MULTI_CHOICE`: Multiple-choice question with more than one correct option. Set `correct_keys` to the array of correct option letters (e.g. [\"A\", \"C\"]).\n"
            "   - `ESSAY`: Open-ended, essay, or short-answer question without predefined options. Set `options` to an empty array `[]`, and provide key grading points or reference answer in `sample_answer`.\n"
            "3. Boundary Handling: If a question is severely truncated or incomplete at the very beginning or end of this chunk due to document splitting, omit it; it will be fully captured in the neighboring overlapping chunk.\n"
            "4. Question Prompt Cleaning: Strip out leading prefixes like 'Câu 1:', 'Question 1.', 'Bài 1:' from the `prompt` string.\n"
            "5. Output Format: Return STRICTLY a valid JSON object matching this schema without any conversational text:\n"
            '{\n'
            '  "questions": [\n'
            '    {\n'
            '      "prompt": "Clean question prompt without question number prefix",\n'
            '      "question_type": "SINGLE_CHOICE" | "MULTI_CHOICE" | "ESSAY",\n'
            '      "options": [\n'
            '        {"key": "A", "text": "Option A text"},\n'
            '        {"key": "B", "text": "Option B text"}\n'
            '      ],\n'
            '      "correct_key": "A",\n'
            '      "correct_keys": ["A"],\n'
            '      "sample_answer": "Reference answer for essay questions or null",\n'
            '      "explanation": "Brief solution rationale or null",\n'
            '      "difficulty": "easy" | "medium" | "hard",\n'
            '      "bloom_level": "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE"\n'
            '    }\n'
            '  ]\n'
            '}\n\n'
            f"<document_chunk>\n{chunk}\n</document_chunk>"
        )

    def _parse_gemini_json(self, raw_json: str) -> List[ExtractedQuestionDraft]:
        cleaned = raw_json.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", cleaned, re.DOTALL)
            if not match:
                return []
            try:
                data = json.loads(match.group(0))
            except json.JSONDecodeError:
                return []

        items = data.get("questions", []) if isinstance(data, dict) else (data if isinstance(data, list) else [])
        results: List[ExtractedQuestionDraft] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            prompt_text = str(item.get("prompt") or "").strip()
            if len(prompt_text) < 3:
                continue

            q_type = str(item.get("question_type") or "SINGLE_CHOICE").upper()
            if q_type not in ("SINGLE_CHOICE", "MULTI_CHOICE", "ESSAY"):
                q_type = "SINGLE_CHOICE"

            raw_opts = item.get("options") or []
            options: List[QuestionOptionSchema] = []
            for idx, opt in enumerate(raw_opts):
                if isinstance(opt, dict) and str(opt.get("text") or "").strip():
                    key = str(opt.get("key") or chr(65 + idx)).strip().upper()
                    options.append(QuestionOptionSchema(key=key, text=str(opt["text"]).strip(), is_correct=False))

            correct_keys = [str(k).strip().upper() for k in (item.get("correct_keys") or []) if str(k).strip()]
            single_key = str(item.get("correct_key") or "").strip().upper()
            if single_key and single_key not in correct_keys:
                correct_keys.insert(0, single_key)

            if q_type != "ESSAY" and len(options) < 2:
                q_type = "ESSAY"

            if q_type != "ESSAY":
                if not correct_keys and options:
                    correct_keys = [options[0].key]
                if len(correct_keys) > 1:
                    q_type = "MULTI_CHOICE"
                for opt in options:
                    opt.is_correct = opt.key in correct_keys
                single_key = correct_keys[0] if correct_keys else ""
            else:
                options = []
                single_key = None
                correct_keys = []

            diff = str(item.get("difficulty") or "medium").lower()
            if diff not in ("easy", "medium", "hard"):
                diff = "medium"

            bloom = str(item.get("bloom_level") or "UNDERSTAND").upper()
            if bloom not in ("REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"):
                bloom = "UNDERSTAND"

            results.append(
                ExtractedQuestionDraft(
                    prompt=prompt_text,
                    question_type=q_type,
                    options=options,
                    correct_key=single_key,
                    correct_keys=correct_keys,
                    sample_answer=str(item.get("sample_answer")).strip() if item.get("sample_answer") else None,
                    explanation=str(item.get("explanation")).strip() if item.get("explanation") else None,
                    difficulty=diff,
                    bloom_level=bloom,
                    confidence_score=0.95,
                )
            )
        return results

    def _read_docx_text(self, content_bytes: bytes) -> str:
        try:
            import docx
            doc = docx.Document(io.BytesIO(content_bytes))
            return "\n".join([p.text for p in doc.paragraphs if p.text.strip()])
        except Exception as ex:
            raise QuestionExtractionFailedException(f"Failed to parse DOCX file: {str(ex)}")

    def _read_pdf_text(self, content_bytes: bytes) -> str:
        try:
            import fitz
            doc = fitz.open(stream=content_bytes, filetype="pdf")
            return "\n".join([page.get_text() for page in doc])
        except ImportError:
            try:
                import pypdf
                reader = pypdf.PdfReader(io.BytesIO(content_bytes))
                return "\n".join([page.extract_text() or "" for page in reader.pages])
            except Exception as ex:
                raise QuestionExtractionFailedException(f"Failed to read PDF pages: {str(ex)}")
        except Exception as ex:
            raise QuestionExtractionFailedException(f"Failed to read PDF with fitz: {str(ex)}")

    def extract_from_text(self, text: str, filename: str = "document.txt") -> ExtractionPreviewResponse:
        """Deterministic regex fallback supporting A-H options, multiple answers, and essay questions."""
        cleaned_text = "\n".join(line.strip() for line in text.replace("\r\n", "\n").replace("\r", "\n").splitlines())
        blocks = self._split_into_question_blocks(cleaned_text)

        drafts: List[ExtractedQuestionDraft] = []
        for block in blocks:
            draft = self._parse_block(block)
            if draft:
                drafts.append(draft)

        if not drafts:
            raise QuestionExtractionFailedException("No valid questions detected in the provided content.")

        return ExtractionPreviewResponse(
            filename=filename,
            total_extracted=len(drafts),
            extraction_mode="regex_fallback",
            questions=drafts,
        )

    def extract_from_docx_bytes(self, content_bytes: bytes, filename: str = "exam.docx") -> ExtractionPreviewResponse:
        return self.extract_from_text(self._read_docx_text(content_bytes), filename=filename)

    def extract_from_pdf_bytes(self, content_bytes: bytes, filename: str = "exam.pdf") -> ExtractionPreviewResponse:
        return self.extract_from_text(self._read_pdf_text(content_bytes), filename=filename)

    def _split_into_question_blocks(self, text: str) -> List[str]:
        matches = list(self.QUESTION_HEADER_PATTERN.finditer(text))
        if not matches:
            has_options = bool(self.OPTION_PATTERN.search(text))
            if has_options:
                lines = [line.strip() for line in text.split("\n") if line.strip()]
                return ["\n".join(lines)] if lines else []
            return []

        blocks = []
        for i, match in enumerate(matches):
            start = match.start()
            end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
            blocks.append(text[start:end].strip())
        return blocks

    def _parse_block(self, block: str) -> Optional[ExtractedQuestionDraft]:
        lines = [line.strip() for line in block.split("\n") if line.strip()]
        if not lines:
            return None

        prompt_lines = []
        options: List[QuestionOptionSchema] = []
        correct_keys: List[str] = []
        explanation = None

        for line in lines:
            ans_match = self.ANSWER_PATTERN.search(line)
            if ans_match:
                found_keys = re.findall(r"[A-Ha-h]", ans_match.group(1))
                for k in found_keys:
                    ku = k.upper()
                    if ku not in correct_keys:
                        correct_keys.append(ku)
                continue

            exp_match = self.EXPLANATION_PATTERN.search(line)
            if exp_match:
                explanation = exp_match.group(1).strip()
                continue

            opt_match = self.OPTION_PATTERN.match(line)
            if opt_match:
                is_starred = opt_match.group(1) == "*"
                key = opt_match.group(2).upper()
                opt_text = opt_match.group(3).strip()
                if is_starred and key not in correct_keys:
                    correct_keys.append(key)
                options.append(QuestionOptionSchema(key=key, text=opt_text, is_correct=is_starred))
            else:
                if not options:
                    cleaned_line = self.QUESTION_HEADER_PATTERN.sub("", line).strip()
                    if cleaned_line:
                        prompt_lines.append(cleaned_line)
                else:
                    options[-1].text += " " + line

        prompt_text = " ".join(prompt_lines).strip()
        if not prompt_text:
            return None

        if len(options) < 2:
            had_header = bool(self.QUESTION_HEADER_PATTERN.search(block))
            had_answer = bool(self.ANSWER_PATTERN.search(block))
            if had_header or had_answer or explanation:
                return ExtractedQuestionDraft(
                    prompt=prompt_text,
                    question_type="ESSAY",
                    options=[],
                    correct_key=None,
                    correct_keys=[],
                    explanation=explanation,
                    difficulty="medium",
                    confidence_score=0.75,
                )
            return None

        has_explicit_answer = bool(correct_keys)
        if not correct_keys:
            correct_keys = [options[0].key]
        for opt in options:
            opt.is_correct = opt.key in correct_keys

        q_type = "MULTI_CHOICE" if len(correct_keys) > 1 else "SINGLE_CHOICE"
        confidence = 1.0 if has_explicit_answer else 0.85
        return ExtractedQuestionDraft(
            prompt=prompt_text,
            question_type=q_type,
            options=options,
            correct_key=correct_keys[0],
            correct_keys=correct_keys,
            explanation=explanation,
            difficulty="medium",
            confidence_score=confidence,
        )
