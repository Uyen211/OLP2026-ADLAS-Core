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

import json
from pathlib import Path
from unittest.mock import AsyncMock, patch
import pytest

from app.modules.examination.exceptions import QuestionExtractionFailedException
from app.modules.examination.extractor_service import (
    QuestionExtractorService,
    _deduplicate_drafts,
    _normalize_prompt_for_dedup,
    chunk_text_with_overlap,
)
from app.modules.examination.schemas import ExtractedQuestionDraft, QuestionOptionSchema

FIXTURES_DIR = Path(__file__).resolve().parent.parent / "fixtures" / "exam_documents"


class TestExtractorHelpers:
    """Tests for text chunking, normalization, and deduplication logic."""

    def test_chunk_text_empty_and_short(self):
        assert chunk_text_with_overlap("") == []
        assert chunk_text_with_overlap("   ") == []

        short = "Cau 1: Test ngan\nA. 1\nB. 2"
        chunks = chunk_text_with_overlap(short, max_chars=100)
        assert len(chunks) == 1
        assert chunks[0] == short

    def test_chunk_text_with_overlap_splits_on_boundaries(self):
        paragraphs = [f"Cau {i}: Day la cau hoi thu {i} ve kien truc he thong phan tan.\nA. Dap an 1\nB. Dap an 2\n" for i in range(1, 30)]
        long_text = "\n".join(paragraphs)

        chunks = chunk_text_with_overlap(long_text, max_chars=400, overlap_chars=80)
        assert len(chunks) > 1
        for chunk in chunks:
            assert len(chunk) <= 450
            assert "Cau" in chunk

    def test_normalize_prompt_for_dedup(self):
        p1 = "Câu 1: Kiến trúc máy tính Von Neumann có đặc điểm gì?"
        p2 = "Question 1. Kiến trúc máy tính Von Neumann có đặc điểm gì???"
        p3 = "câu 1 - Kiến trúc máy tính Von Neumann có đặc điểm gì"

        norm1 = _normalize_prompt_for_dedup(p1)
        norm2 = _normalize_prompt_for_dedup(p2)
        norm3 = _normalize_prompt_for_dedup(p3)

        assert norm1 == norm2 == norm3
        assert "kiến trúc máy tính von neumann" in norm1

    def test_deduplicate_drafts_keeps_richer_version(self):
        draft_lean = ExtractedQuestionDraft(
            prompt="Câu 1: Thuật toán QuickSort",
            question_type="SINGLE_CHOICE",
            options=[QuestionOptionSchema(key="A", text="O(n log n)", is_correct=True)],
            correct_keys=["A"],
        )

        draft_rich = ExtractedQuestionDraft(
            prompt="Question 1. Thuật toán QuickSort",
            question_type="SINGLE_CHOICE",
            options=[
                QuestionOptionSchema(key="A", text="O(n log n)", is_correct=True),
                QuestionOptionSchema(key="B", text="O(n^2)", is_correct=False),
            ],
            correct_key="A",
            correct_keys=["A"],
            explanation="Độ phức tạp trung bình là O(n log n)",
        )

        draft_other = ExtractedQuestionDraft(
            prompt="Câu 2: Giao thức TCP",
            question_type="SINGLE_CHOICE",
            options=[
                QuestionOptionSchema(key="A", text="Hướng kết nối", is_correct=True),
                QuestionOptionSchema(key="B", text="Phi kết nối", is_correct=False),
            ],
            correct_keys=["A"],
        )

        deduped = _deduplicate_drafts([draft_lean, draft_other, draft_rich])
        assert len(deduped) == 2
        # Richer version of Q1 was retained
        q1 = next(q for q in deduped if "quicksort" in _normalize_prompt_for_dedup(q.prompt))
        assert len(q1.options) == 2
        assert q1.explanation == "Độ phức tạp trung bình là O(n log n)"


class TestGeminiPromptAndParsing:
    """Tests for English prompt construction and robust JSON parsing."""

    def test_build_gemini_prompt_in_english(self):
        service = QuestionExtractorService()
        chunk = "Sample question text chunk"
        prompt = service._build_gemini_prompt(chunk, 1, 2)

        # Assert prompt instructions are in English
        assert "You are an expert academic psychometrician" in prompt
        assert "Analyze the document text excerpt below (Part 1/2)" in prompt
        assert "Language Preservation" in prompt
        assert "SINGLE_CHOICE" in prompt
        assert "MULTI_CHOICE" in prompt
        assert "ESSAY" in prompt
        assert "<document_chunk>\nSample question text chunk\n</document_chunk>" in prompt

    def test_parse_gemini_json_standard(self):
        service = QuestionExtractorService()
        raw = json.dumps({
            "questions": [
                {
                    "prompt": "Giao thức nào hoạt động ở tầng Transport?",
                    "question_type": "SINGLE_CHOICE",
                    "options": [{"key": "A", "text": "TCP"}, {"key": "B", "text": "IP"}],
                    "correct_key": "A",
                    "correct_keys": ["A"],
                    "difficulty": "medium",
                    "bloom_level": "UNDERSTAND",
                },
                {
                    "prompt": "Thuộc tính ACID bao gồm những gì?",
                    "question_type": "MULTI_CHOICE",
                    "options": [
                        {"key": "A", "text": "Atomicity"},
                        {"key": "B", "text": "Consistency"},
                        {"key": "C", "text": "Durability"},
                    ],
                    "correct_keys": ["A", "B", "C"],
                    "difficulty": "hard",
                    "bloom_level": "APPLY",
                },
                {
                    "prompt": "Giải thích nguyên lý Raft Consensus?",
                    "question_type": "ESSAY",
                    "options": [],
                    "sample_answer": "Raft sử dụng bầu chọn Leader và heartbeat timeout...",
                    "difficulty": "hard",
                    "bloom_level": "ANALYZE",
                },
            ]
        })

        parsed = service._parse_gemini_json(raw)
        assert len(parsed) == 3
        assert parsed[0].question_type == "SINGLE_CHOICE"
        assert parsed[0].correct_keys == ["A"]
        assert parsed[1].question_type == "MULTI_CHOICE"
        assert parsed[1].correct_keys == ["A", "B", "C"]
        assert parsed[2].question_type == "ESSAY"
        assert "Raft" in (parsed[2].sample_answer or "")

    def test_parse_gemini_json_with_markdown_fencing(self):
        service = QuestionExtractorService()
        raw = "```json\n" + json.dumps({
            "questions": [
                {
                    "prompt": "Bộ nhớ cache nằm ở đâu?",
                    "question_type": "SINGLE_CHOICE",
                    "options": [{"key": "A", "text": "Trong CPU"}, {"key": "B", "text": "Trên ổ cứng"}],
                    "correct_key": "A",
                }
            ]
        }) + "\n```"

        parsed = service._parse_gemini_json(raw)
        assert len(parsed) == 1
        assert parsed[0].prompt == "Bộ nhớ cache nằm ở đâu?"

    def test_parse_gemini_json_converts_under_two_options_to_essay(self):
        service = QuestionExtractorService()
        raw = json.dumps({
            "questions": [
                {
                    "prompt": "Hãy nêu khái niệm Deadlock?",
                    "question_type": "SINGLE_CHOICE",
                    "options": [{"key": "A", "text": "Là trạng thái chờ đợi lẫn nhau"}],
                    "correct_key": "A",
                }
            ]
        })
        parsed = service._parse_gemini_json(raw)
        assert len(parsed) == 1
        assert parsed[0].question_type == "ESSAY"


class TestAIExtractionFlow:
    """Tests for end-to-end extraction with simulated AI responses and fallback."""

    @pytest.mark.asyncio
    async def test_extract_from_text_ai_success_with_mixed_types(self):
        service = QuestionExtractorService()
        mock_ai_response = json.dumps({
            "questions": [
                {
                    "prompt": "Giấy phép nào mang tính copyleft mạnh?",
                    "question_type": "SINGLE_CHOICE",
                    "options": [
                        {"key": "A", "text": "MIT"},
                        {"key": "B", "text": "Apache 2.0"},
                        {"key": "C", "text": "GPLv3"},
                    ],
                    "correct_key": "C",
                    "correct_keys": ["C"],
                    "difficulty": "medium",
                },
                {
                    "prompt": "Các framework hỗ trợ async trong Python?",
                    "question_type": "MULTI_CHOICE",
                    "options": [
                        {"key": "A", "text": "FastAPI"},
                        {"key": "B", "text": "asyncio"},
                        {"key": "C", "text": "Tkinter"},
                    ],
                    "correct_keys": ["A", "B"],
                    "difficulty": "medium",
                },
                {
                    "prompt": "Giải thích cơ chế Poka-yoke khi khóa sổ điểm?",
                    "question_type": "ESSAY",
                    "options": [],
                    "sample_answer": "Yêu cầu nhập KHOA DIEM và trigger PostgreSQL...",
                    "difficulty": "hard",
                },
            ]
        })

        with patch("app.modules.examination.extractor_service.AIGatewayService._call_gemini_raw", new_callable=AsyncMock) as mock_gemini:
            mock_gemini.return_value = mock_ai_response

            content = (FIXTURES_DIR / "comprehensive_mixed_exam.txt").read_text(encoding="utf-8")
            res = await service.extract_from_text_ai(content, filename="comprehensive_mixed_exam.txt")

            assert res.extraction_mode == "gemini_ai"
            assert res.total_extracted == 3
            assert [q.question_type for q in res.questions] == ["SINGLE_CHOICE", "MULTI_CHOICE", "ESSAY"]

    @pytest.mark.asyncio
    async def test_extract_from_text_ai_fallback_to_regex_when_gemini_fails(self):
        service = QuestionExtractorService()
        with patch("app.modules.examination.extractor_service.AIGatewayService._call_gemini_raw", new_callable=AsyncMock) as mock_gemini:
            mock_gemini.return_value = None  # Simulate Gemini timeout or unavailable

            content = (FIXTURES_DIR / "single_choice_sample.txt").read_text(encoding="utf-8")
            res = await service.extract_from_text_ai(content, filename="single_choice_sample.txt")

            assert res.extraction_mode == "regex_fallback"
            assert res.total_extracted >= 3
            for q in res.questions:
                assert len(q.options) >= 2
                assert q.question_type == "SINGLE_CHOICE"

    @pytest.mark.asyncio
    async def test_extract_from_text_ai_empty_raises_exception(self):
        service = QuestionExtractorService()
        with pytest.raises(QuestionExtractionFailedException):
            await service.extract_from_text_ai("   \n\r  ", filename="empty.txt")

    @pytest.mark.asyncio
    async def test_extract_from_all_simulated_documents(self):
        service = QuestionExtractorService()
        for doc_name in ["single_choice_sample.txt", "multi_choice_sample.txt", "essay_sample.txt", "comprehensive_mixed_exam.txt"]:
            path = FIXTURES_DIR / doc_name
            assert path.exists()
            content = path.read_text(encoding="utf-8")
            assert len(content) > 100

            # Test deterministic fallback parser extracts valid items
            regex_preview = service.extract_from_text(content, filename=doc_name)
            assert regex_preview.filename == doc_name
            assert regex_preview.extraction_mode == "regex_fallback"
