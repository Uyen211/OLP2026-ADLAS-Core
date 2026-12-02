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

"""Prompt builders and deterministic fallbacks for Viva summarization and question generation."""

import re
from typing import Any, Dict, List, Optional


def build_summarize_code_prompt(raw_content: str, title_hint: str) -> str:
    """Build Gemini Call-1 prompt for code repository AST summary."""
    return (
        f"<repository>\n{raw_content}\n</repository>\n\n"
        f"=== CHỈ DẪN TÓM TẮT MÃ NGUỒN ({title_hint}) ===\n"
        "Hãy đọc cấu trúc thư mục và mã nguồn AST ở trên, viết một bản tóm tắt kỹ thuật bằng tiếng Việt "
        "(tối đa 500 từ) theo đúng 4 mục sau:\n"
        "1. Kiến trúc tổng thể & các module chính (nêu rõ tên file/thư mục quan trọng).\n"
        "2. Luồng xử lý nghiệp vụ cốt lõi, thuật toán hoặc cơ chế kỹ thuật chính.\n"
        "3. Mô hình dữ liệu, API endpoint hoặc tương tác giữa các tầng.\n"
        "4. Điểm cần kiểm chứng về xử lý ngoại lệ, bảo mật hoặc hiệu năng.\n"
        "Yêu cầu: Chỉ nêu tên file, hàm, lớp có thật trong thẻ <repository> ở trên."
    )


def build_summarize_doc_prompt(raw_content: str, title_hint: str) -> str:
    """Build Gemini Call-1 prompt for single-call document summary."""
    return (
        f"<document>\n{raw_content}\n</document>\n\n"
        f"=== CHỈ DẪN TÓM TẮT TÀI LIỆU ({title_hint}) ===\n"
        "Hãy đọc toàn bộ tài liệu trong thẻ <document> ở trên và viết một bản tóm tắt học thuật "
        "bằng tiếng Việt (khoảng 350-500 từ) theo đúng 4 mục sau:\n"
        "1. Bài toán & Mục tiêu chính.\n"
        "2. Phương pháp, giải pháp hoặc mô hình do CHÍNH TÁC GIẢ đề xuất và thực hiện "
        "(tách bạch rõ với phần điểm lại nghiên cứu của các tác giả khác).\n"
        "3. Dữ liệu, công cụ, quy trình hoặc thiết lập thực nghiệm.\n"
        "4. Kết quả chính đạt được, đóng góp mới và hạn chế.\n"
        "Yêu cầu: Chỉ dùng thông tin có thật trong <document>, giữ nguyên tên mô hình, bộ dữ liệu và số liệu thực nghiệm."
    )


def build_viva_prompt(
    *,
    course_name: str,
    assignment_title: str,
    project_title: str,
    digest_type: str,
    digest_content: str,
    ai_disclosure: Dict[str, Any],
    question_count: int,
    difficulty: str = "MEDIUM",
    member_variant: str = "",
    learning_objectives: Optional[List[Dict[str, Any]]] = None,
    weight_percent: Optional[float] = None,
) -> str:
    """Build Gemini Call-2 prompt for adaptive oral defense questions."""
    self_pct = ai_disclosure.get("self_contribution_pct", 100)
    tools = ", ".join(ai_disclosure.get("tools_used", [])) or "None reported"
    desc = ai_disclosure.get("usage_description", "None provided")
    proj_str = project_title.strip() if project_title else assignment_title
    c_name = course_name.strip() if course_name else "University Course"
    lo_lines = ""
    if learning_objectives:
        formatted_los = "\n".join(
            f"- {lo.get('code', 'LO')} (Bloom: {lo.get('bloom_level', 'APPLY')}): {lo.get('description', '')}"
            for lo in learning_objectives
        )
        weight_note = f" | Assignment Weight: {weight_percent}%" if weight_percent is not None else ""
        lo_lines = f"\n- Learning Objectives{weight_note}:\n{formatted_los}"

    return f"""<submission_summary>
- Course: {c_name}
- Assignment: {assignment_title}
- Student Project Title: {proj_str}
- Submission Type: {digest_type}
- AI Disclosure: {self_pct}% self-work | Tools: {tools} | Notes: {desc}{lo_lines}

{digest_content}
</submission_summary>

=== INSTRUCTIONS ===
You are a strict university oral defense examiner. Based ONLY on <submission_summary> above, formulate {question_count} probing oral defense questions in natural, academic Vietnamese. Difficulty: {difficulty}. {member_variant}
Difficulty rules are strict: EASY asks one short, concrete, single-step explanation (maximum 35 whitespace-separated words); MEDIUM asks one reasoning/trade-off question (maximum 60 words); HARD asks one edge-case/limit/alternative-validation question (maximum 90 words). Do not combine multiple tasks with "and then", numbered clauses or several question marks. The question must still be answerable from this saved summary; never invent implementation details.
1. Every question MUST reference specific file names, classes/functions, methodologies, datasets, or experimental metrics from <submission_summary>. Generic questions that could apply to any project are STRICTLY FORBIDDEN.
2. Focus on the student's own design decisions, implementation trade-offs, edge cases, and result validation (do NOT ask generic literature-review recall questions).
3. Include at least 1 question verifying how the student tested or validated the parts where AI ({tools}) assisted.
4. Return strictly a valid JSON array of {question_count} objects without markdown fences:
[
  {{
    "id": "q1",
    "question_index": 1,
    "total_questions": {question_count},
    "question_text": "...",
    "category": "DEFENSE"
  }}
]"""


def normalize_questions(raw: Any, expected_count: int, difficulty: str = "MEDIUM") -> Optional[List[Dict[str, Any]]]:
    """Validate and normalize LLM JSON output to guarantee VivaQuestionSchema compliance."""
    if not isinstance(raw, list) or len(raw) < expected_count:
        return None
    normalized: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw[:expected_count]):
        if not isinstance(item, dict):
            return None
        text = str(item.get("question_text") or item.get("question") or "").strip()
        if not text:
            return None
        word_limit = {"EASY": 35, "MEDIUM": 60, "HARD": 90}.get(str(difficulty).upper(), 60)
        if len(text.split()) > word_limit:
            return None
        normalized.append({
            "id": str(item.get("id") or f"q{idx + 1}"),
            "question_index": idx + 1,
            "total_questions": expected_count,
            "question_text": text,
            "category": str(item.get("category") or "DEFENSE"),
        })
    return normalized


def generate_deterministic_questions(
    *,
    assignment_title: str,
    project_title: str,
    digest_type: str,
    digest_content: str,
    ai_disclosure: Dict[str, Any],
    question_count: int,
) -> List[Dict[str, Any]]:
    """Last-resort offline fallback when Gemini API is completely unreachable."""
    self_pct = ai_disclosure.get("self_contribution_pct", 100)
    tools = ", ".join(ai_disclosure.get("tools_used", [])) or "công cụ hỗ trợ"
    ai_desc = ai_disclosure.get("usage_description", "").strip()
    proj_str = project_title.strip() if project_title else assignment_title

    file_refs = re.findall(r"[\w./-]+\.(?:py|ts|tsx|js|mjs|sql|java|cpp|go)", digest_content or "")
    unique_files = list(dict.fromkeys(file_refs))[:3]
    file_hint = ", ".join(unique_files) if unique_files else "các mô-đun chính trong bài nộp"

    if digest_type == "CODE":
        candidates = [
            ("ARCHITECTURE_CODE", f"Trong mã nguồn của đề tài '{proj_str}' (tại {file_hint}), hãy giải thích luồng xử lý chính và lý do bạn tổ chức cấu trúc các thành phần như vậy?"),
            ("EDGE_CASE_TESTING", f"Khi triển khai xử lý dữ liệu và ngoại lệ trong {file_hint}, bạn đã kiểm thử những tình huống biên (edge cases) nào?"),
            ("AI_MASTERY", f"Bạn khai báo tự làm {self_pct}% và có sử dụng {tools} ({ai_desc[:80] if ai_desc else 'hỗ trợ'}). Bạn đã kiểm chứng tính đúng đắn của phần mã nguồn do AI gợi ý như thế nào?"),
            ("TRADE_OFFS_LIMITATIONS", f"Đâu là điểm nghẽn hoặc đánh đổi kỹ thuật lớn nhất trong thiết kế hiện tại của '{proj_str}'?"),
        ]
    else:
        candidates = [
            ("CORE_METHODOLOGY", f"Trong đề tài '{proj_str}', hãy giải thích phương pháp hoặc giải pháp trọng tâm mà bạn đã lựa chọn và ưu thế so với các hướng tiếp cận khác?"),
            ("VALIDATION_EVALUATION", f"Để đánh giá hiệu quả thực tế của '{proj_str}', bạn đã sử dụng dữ liệu, minh chứng và chỉ số đánh giá cụ thể nào?"),
            ("AI_MASTERY", f"Bạn khai báo tự làm {self_pct}% và có sử dụng {tools} ({ai_desc[:80] if ai_desc else 'hỗ trợ'}). Bạn đã kiểm chứng tính xác thực của nội dung do AI hỗ trợ như thế nào?"),
            ("LIMITATIONS", f"Những hạn chế hoặc sai số nào còn tồn tại trong nghiên cứu '{proj_str}' và hướng khắc phục của bạn?"),
        ]

    return [
        {
            "id": f"q{i + 1}",
            "question_index": i + 1,
            "total_questions": question_count,
            "question_text": candidates[i % len(candidates)][1],
            "category": candidates[i % len(candidates)][0],
        }
        for i in range(question_count)
    ]
