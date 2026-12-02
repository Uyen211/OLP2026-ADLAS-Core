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

"""Block parser for regex-based question extraction."""

import re
from typing import List, Optional
from app.modules.examination.schemas import ExtractedQuestionDraft, QuestionOptionSchema

QUESTION_HEADER_PATTERN = re.compile(
    r"(?im)^\s*(?:câu\s*(?:hỏi\s*)?|question\s*|q\s*|bài\s*)?(\d+)\s*[:.)\-]\s+"
)
OPTION_PATTERN = re.compile(r"^\s*(\*?)\s*([A-Ha-h])\s*[.)\-:]\s+(.+)$")
ANSWER_PATTERN = re.compile(
    r"(?i)^\s*(?:đáp\s*án(?:\s*đúng)?|answer|key|correct)\s*[:\-]\s*(.+)$"
)
EXPLANATION_PATTERN = re.compile(
    r"(?i)^\s*(?:giải\s*thích|explanation|lời\s*giải|hướng\s*dẫn)\s*[:\-]\s*(.+)$"
)


def parse_question_block(block: str) -> Optional[ExtractedQuestionDraft]:
    """Parse a single text block into an ExtractedQuestionDraft."""
    lines = [line.strip() for line in block.split("\n") if line.strip()]
    if not lines:
        return None

    prompt_lines = []
    options: List[QuestionOptionSchema] = []
    correct_keys: List[str] = []
    explanation = None

    for line in lines:
        ans_match = ANSWER_PATTERN.search(line)
        if ans_match:
            found_keys = re.findall(r"[A-Ha-h]", ans_match.group(1))
            for k in found_keys:
                ku = k.upper()
                if ku not in correct_keys:
                    correct_keys.append(ku)
            continue

        exp_match = EXPLANATION_PATTERN.search(line)
        if exp_match:
            explanation = exp_match.group(1).strip()
            continue

        opt_match = OPTION_PATTERN.match(line)
        if opt_match:
            is_starred = opt_match.group(1) == "*"
            key = opt_match.group(2).upper()
            opt_text = opt_match.group(3).strip()
            if is_starred and key not in correct_keys:
                correct_keys.append(key)
            options.append(QuestionOptionSchema(key=key, text=opt_text, is_correct=is_starred))
        else:
            if not options:
                cleaned_line = QUESTION_HEADER_PATTERN.sub("", line).strip()
                if cleaned_line:
                    prompt_lines.append(cleaned_line)
            else:
                options[-1].text += " " + line

    prompt_text = " ".join(prompt_lines).strip()
    if not prompt_text:
        return None

    if len(options) < 2:
        had_header = bool(QUESTION_HEADER_PATTERN.search(block))
        had_answer = bool(ANSWER_PATTERN.search(block))
        if had_header or had_answer or explanation:
            return ExtractedQuestionDraft(
                prompt=prompt_text, question_type="ESSAY", options=[],
                correct_key=None, correct_keys=[], explanation=explanation,
                difficulty="MEDIUM", confidence_score=0.75,
            )
        return None

    has_explicit_answer = bool(correct_keys)
    if not correct_keys:
        correct_keys = [options[0].key]
    for opt in options:
        opt.is_correct = opt.key in correct_keys

    q_type = "MULTI_CHOICE" if len(correct_keys) > 1 else "SINGLE_CHOICE"
    return ExtractedQuestionDraft(
        prompt=prompt_text, question_type=q_type, options=options,
        correct_key=correct_keys[0], correct_keys=correct_keys,
        explanation=explanation, difficulty="MEDIUM",
        confidence_score=1.0 if has_explicit_answer else 0.85,
    )
