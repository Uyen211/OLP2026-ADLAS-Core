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

"""Learning Materials & Socratic AI bounded context (T2-P-M2-01..04)."""

import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.repository import LearningRepository


async def is_lo_referenced_by_learning(
    db: AsyncSession,
    lo_id: uuid.UUID,
) -> bool:
    """BR-LO-01 callback preventing deletion of LOs referenced by learning materials."""
    return await LearningRepository(db).is_lo_referenced(lo_id)


def register_learning_hooks() -> None:
    """Register cross-module hooks with CoursePublicService without direct foreign-schema queries."""
    CoursePublicService.register_lo_reference_checker(
        "learning_materials",
        is_lo_referenced_by_learning,
    )


register_learning_hooks()
