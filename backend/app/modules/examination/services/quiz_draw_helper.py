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

from typing import List
import uuid
from app.modules.examination.exceptions import (
    ExaminationNotFoundException, ExaminationValidationException, InsufficientQuestionsException,
)
from app.modules.examination.models import Question
from app.modules.examination.schemas import DrawRuleSchema, QuizMatrixRuleSchema
from app.modules.examination.snapshot import (
    DrawRule, MatrixRule, select_questions_by_draw_rules, select_questions_by_matrix,
)

class QuizDrawHelperMixin:
    async def _draw_questions_from_draw_rules(
        self,
        course_id: uuid.UUID,
        draw_rules_schema: List[DrawRuleSchema],
    ) -> List[Question]:
        rules: List[DrawRule] = []
        pools: List[List[Question]] = []
        for item in draw_rules_schema:
            pool = await self.repo.list_questions_for_draw_rule(
                course_id=course_id,
                folder_id=item.folder_id,
                bank_id=item.bank_id,
                difficulty=item.difficulty,
            )
            rules.append(
                DrawRule(
                    count=item.count,
                    folder_id=item.folder_id,
                    bank_id=item.bank_id,
                    difficulty=item.difficulty,
                )
            )
            pools.append(pool)
        return select_questions_by_draw_rules(rules, pools)

    async def _draw_questions_from_matrix(
        self,
        course_id: uuid.UUID,
        matrix_rules_schema: List[QuizMatrixRuleSchema],
    ) -> List[Question]:
        rules: List[MatrixRule] = []
        pools: List[List[Question]] = []
        for item in matrix_rules_schema:
            bank = await self.repo.get_question_bank_by_id(item.bank_id)
            if bank is None or bank.course_id != course_id:
                raise ExaminationNotFoundException(
                    "Danh muc ngan hang trong ma tran de thi khong thuoc mon hoc nay."
                )
            bloom_val = item.bloom_level.value if item.bloom_level else None
            pool = await self.repo.list_active_questions_for_matrix(
                bank_id=item.bank_id,
                bloom_level=bloom_val,
                lo_id=item.lo_id,
            )
            rules.append(
                MatrixRule(
                    bank_id=item.bank_id,
                    count=item.count,
                    bloom_level=bloom_val,
                    lo_id=item.lo_id,
                )
            )
            pools.append(pool)

        return select_questions_by_matrix(rules, pools)

    async def _draw_questions_by_ids(
        self,
        course_id: uuid.UUID,
        question_ids: List[uuid.UUID],
    ) -> List[Question]:
        selected: List[Question] = []
        seen = set()
        for qid in question_ids:
            if qid in seen:
                continue
            q = await self.repo.get_question_by_id(qid, include_inactive=False)
            if q is None:
                raise InsufficientQuestionsException(
                    detail=f"Cau hoi {qid} khong ton tai hoac da bi xoa.",
                    requested=len(question_ids),
                    available=len(selected),
                )
            bank = await self.repo.get_question_bank_by_id(q.bank_id)
            if bank is None or bank.course_id != course_id:
                raise ExaminationForbiddenException(
                    "Khong the chon cau hoi thuoc mon hoc khac."
                )
            seen.add(qid)
            selected.append(q)
        return selected
