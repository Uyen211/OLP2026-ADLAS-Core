# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Facade re-exporting Learning services for backward-compatible imports."""

from app.modules.learning.services.checkpoint_ai_service import LearningCheckpointService
from app.modules.learning.services.material_content_service import LearningMaterialService
from app.modules.learning.services.module_service import LearningModuleService

__all__ = [
    "LearningCheckpointService",
    "LearningMaterialService",
    "LearningModuleService",
]
