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

"""Transactional Gradebook facade delegating to specialized sub-services."""

from typing import List, Optional
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.gradebook.repository import GradebookRepository
from app.modules.gradebook.schemas import (
    CalculationBreakdownResponse,
    GradeCellUpdate,
    GradeCellUpdateResponse,
    GradeColumnCreate,
    GradeColumnResponse,
    GradeColumnUpdate,
    GradeHistoryItem,
    GradebookPageResponse,
    GradebookStructureResponse,
    GradebookStructureUpdate,
    RecalculateResponse,
)
from app.modules.gradebook.services.base_helper import GradebookBaseHelper
from app.modules.gradebook.services.breakdown_service import GradebookBreakdownService
from app.modules.gradebook.services.calculation_service import GradebookCalculationService
from app.modules.gradebook.services.grade_cell_service import GradeCellService
from app.modules.gradebook.services.structure_service import GradebookStructureService
from app.modules.system.models import User


class GradebookService(GradebookBaseHelper):
    """Facade preserving backward-compatible GradebookService API."""

    def __init__(self, db: AsyncSession, repo: Optional[GradebookRepository] = None):
        super().__init__(db, repo)
        self._structure = GradebookStructureService(db, self.repo)
        self._calc = GradebookCalculationService(db, self.repo)
        self._breakdown = GradebookBreakdownService(db, self.repo)
        self._cells = GradeCellService(db, self.repo)

    async def _assert_instructor(self, course_id: uuid.UUID, actor: User) -> None:
        await self.assert_instructor(course_id, actor)

    async def _assert_unlocked(self, course_id: uuid.UUID) -> None:
        await self.assert_unlocked(course_id)

    @staticmethod
    def _subweights_ready(groups, columns) -> bool:
        return GradebookBaseHelper.subweights_ready(groups, columns)

    @classmethod
    def _categories_ready(cls, categories, groups, columns) -> bool:
        return GradebookBaseHelper.categories_ready(categories, groups, columns)

    @classmethod
    def _ensure_ready(cls, categories, groups, columns) -> None:
        GradebookCalculationService.ensure_ready(categories, groups, columns)

    async def get_structure(self, course_id: uuid.UUID, actor: User) -> GradebookStructureResponse:
        return await self._structure.get_structure(course_id, actor)

    async def update_structure(
        self, course_id: uuid.UUID, payload: GradebookStructureUpdate, actor: User
    ) -> GradebookStructureResponse:
        return await self._structure.update_structure(course_id, payload, actor)

    async def create_column(
        self, course_id: uuid.UUID, group_id: uuid.UUID, payload: GradeColumnCreate, actor: User
    ) -> GradeColumnResponse:
        return await self._structure.create_column(course_id, group_id, payload, actor)

    async def update_column(
        self, course_id: uuid.UUID, column_id: uuid.UUID, payload: GradeColumnUpdate, actor: User
    ) -> GradeColumnResponse:
        return await self._structure.update_column(course_id, column_id, payload, actor)

    async def get_breakdown(
        self, course_id: uuid.UUID, user_id: uuid.UUID, actor: User
    ) -> CalculationBreakdownResponse:
        return await self._breakdown.get_breakdown(course_id, user_id, actor)

    async def recalculate(self, course_id: uuid.UUID, actor: User) -> RecalculateResponse:
        return await self._calc.recalculate(course_id, actor)

    async def get_gradebook(self, course_id: uuid.UUID, actor: User) -> GradebookPageResponse:
        return await self._breakdown.get_gradebook(course_id, actor)

    async def update_cell(
        self, course_id: uuid.UUID, payload: GradeCellUpdate, actor: User
    ) -> GradeCellUpdateResponse:
        return await self._cells.update_cell(course_id, payload, actor)

    async def get_history(
        self, course_id: uuid.UUID, user_id: uuid.UUID, column_id: uuid.UUID, actor: User
    ) -> List[GradeHistoryItem]:
        return await self._cells.get_history(course_id, user_id, column_id, actor)
