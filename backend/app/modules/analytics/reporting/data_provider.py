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

"""Read-only reporting adapters backed only by bounded-context public contracts."""

from dataclasses import dataclass, field
from decimal import Decimal
from typing import Dict, List, Protocol, Tuple
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.assessment.public_api import AssessmentPublicService
from app.modules.course.public_api import CoursePublicService, LODTO
from app.modules.gradebook.contracts import (
    CourseGradeMatrixDTO,
    GradebookLockDTO,
    GradeCellDTO,
    GradeColumnDTO,
)
from app.modules.gradebook.public_api import GradebookPublicService


@dataclass(frozen=True)
class LoCompetencyDTO:
    lo: LODTO
    criterion_titles: Tuple[str, ...]
    criterion_max_points: Decimal
    criterion_id_to_lo_id: Dict[str, str] = field(default_factory=dict)


class GradebookExportProvider(Protocol):
    """Contract consumed by reporting service and file builders."""

    async def get_lock_status(self, course_id: uuid.UUID) -> GradebookLockDTO: ...

    async def get_grade_matrix(self, course_id: uuid.UUID) -> CourseGradeMatrixDTO: ...

    async def get_lo_competency_profile(self, course_id: uuid.UUID) -> List[LoCompetencyDTO]: ...


class DefaultGradebookExportProvider:
    """Compose report inputs from Gradebook, Assessment, and Course public APIs."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.gradebook = GradebookPublicService(db)
        self.assessment = AssessmentPublicService(db)
        self.course = CoursePublicService(db)

    async def get_lock_status(self, course_id: uuid.UUID) -> GradebookLockDTO:
        return await self.gradebook.get_lock_status(course_id)

    async def get_grade_matrix(self, course_id: uuid.UUID) -> CourseGradeMatrixDTO:
        return await self.gradebook.get_grade_matrix(course_id)

    async def get_lo_competency_profile(self, course_id: uuid.UUID) -> List[LoCompetencyDTO]:
        los = await self.course.get_learning_objectives(course_id)
        criteria = await self.assessment.get_course_rubric_criteria(course_id)
        titles: Dict[uuid.UUID, List[str]] = {}
        maximums: Dict[uuid.UUID, Decimal] = {}
        criterion_map: Dict[str, str] = {}
        for criterion in criteria:
            if criterion.lo_id is None:
                continue
            titles.setdefault(criterion.lo_id, []).append(criterion.title)
            maximums[criterion.lo_id] = maximums.get(criterion.lo_id, Decimal("0")) + criterion.max_points
            criterion_map[str(criterion.id)] = str(criterion.lo_id)
        return [
            LoCompetencyDTO(
                lo=lo,
                criterion_titles=tuple(titles.get(lo.id, [])),
                criterion_max_points=maximums.get(lo.id, Decimal("0")),
                criterion_id_to_lo_id={
                    criterion_id: lo_id for criterion_id, lo_id in criterion_map.items()
                    if lo_id == str(lo.id)
                },
            )
            for lo in los
        ]
