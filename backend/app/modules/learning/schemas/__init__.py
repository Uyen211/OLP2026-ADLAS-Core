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

"""Re-exported schemas for Learning context."""

from app.modules.learning.schemas.checkpoint import (
    BatchCheckpointCreateRequest,
    BatchCheckpointCreateResponse,
    CheckpointCreate,
    CheckpointInstructorResponse,
    CheckpointStudentResponse,
    CheckpointSubmitRequest,
    CheckpointSubmitResponse,
    CheckpointSuggestionItem,
    CheckpointSuggestionsResponse,
    CheckpointUpdate,
    GenerateCheckpointSuggestionsRequest,
    MaterialPageItem,
    MaterialSectionsResponse,
    MaterialStructuredContentResponse,
    SectionItem,
    SuggestPageCheckpointRequest,
)
from app.modules.learning.schemas.module_material import (
    MaterialCreate,
    MaterialResponse,
    MaterialUpdate,
    MaterialUploadResponse,
    ModuleCreate,
    ModuleReorderRequest,
    ModuleResponse,
    ModuleUpdate,
    PublishToggleRequest,
)
from app.modules.learning.schemas.socratic import (
    ConfidenceLevel,
    SocraticAssignedStart,
    SocraticCriterion,
    SocraticExerciseInput,
    SocraticExercisePatch,
    SocraticInput,
    SocraticSessionPatch,
    SocraticTurnInput,
)

__all__ = [
    "BatchCheckpointCreateRequest",
    "BatchCheckpointCreateResponse",
    "CheckpointCreate",
    "CheckpointInstructorResponse",
    "CheckpointStudentResponse",
    "CheckpointSubmitRequest",
    "CheckpointSubmitResponse",
    "CheckpointSuggestionItem",
    "CheckpointSuggestionsResponse",
    "CheckpointUpdate",
    "ConfidenceLevel",
    "GenerateCheckpointSuggestionsRequest",
    "MaterialCreate",
    "MaterialPageItem",
    "MaterialResponse",
    "MaterialSectionsResponse",
    "MaterialStructuredContentResponse",
    "MaterialUpdate",
    "MaterialUploadResponse",
    "ModuleCreate",
    "ModuleReorderRequest",
    "ModuleResponse",
    "ModuleUpdate",
    "PublishToggleRequest",
    "SectionItem",
    "SocraticAssignedStart",
    "SocraticCriterion",
    "SocraticExerciseInput",
    "SocraticExercisePatch",
    "SocraticInput",
    "SocraticSessionPatch",
    "SocraticTurnInput",
    "SuggestPageCheckpointRequest",
]
