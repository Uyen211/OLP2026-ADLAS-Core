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

"""Facade re-exporting Learning services for backward-compatible imports."""

from app.modules.learning.services.checkpoint_ai_service import LearningCheckpointService
from app.modules.learning.services.material_content_service import LearningMaterialService
from app.modules.learning.services.module_service import LearningModuleService

__all__ = [
    "LearningCheckpointService",
    "LearningMaterialService",
    "LearningModuleService",
]
