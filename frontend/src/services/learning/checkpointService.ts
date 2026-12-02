// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import type {
  CheckpointCreatePayload,
  CheckpointSubmitResult,
  CheckpointSuggestion,
  CheckpointUpdatePayload,
  GenerateCheckpointSuggestionsRequest,
  MaterialCheckpoint,
  MaterialSectionsResponse,
  SuggestPageCheckpointRequest,
} from "../../types/learning";
import { httpRequest } from "../httpClient";

export const checkpointService = {
  listCheckpoints(courseId: string, materialId: string): Promise<MaterialCheckpoint[]> {
    return httpRequest<MaterialCheckpoint[]>(
      `/courses/${courseId}/learning/materials/${materialId}/checkpoints`
    );
  },

  createCheckpoint(
    courseId: string,
    materialId: string,
    payload: CheckpointCreatePayload
  ): Promise<MaterialCheckpoint> {
    return httpRequest<MaterialCheckpoint>(
      `/courses/${courseId}/learning/materials/${materialId}/checkpoints`,
      { method: "POST", body: payload }
    );
  },

  updateCheckpoint(
    courseId: string,
    checkpointId: string,
    payload: CheckpointUpdatePayload
  ): Promise<MaterialCheckpoint> {
    return httpRequest<MaterialCheckpoint>(
      `/courses/${courseId}/learning/checkpoints/${checkpointId}`,
      { method: "PUT", body: payload }
    );
  },

  deleteCheckpoint(courseId: string, checkpointId: string): Promise<void> {
    return httpRequest<void>(`/courses/${courseId}/learning/checkpoints/${checkpointId}`, {
      method: "DELETE",
    });
  },

  submitCheckpoint(
    courseId: string,
    checkpointId: string,
    selectedOption: string
  ): Promise<CheckpointSubmitResult> {
    return httpRequest<CheckpointSubmitResult>(
      `/courses/${courseId}/learning/checkpoints/${checkpointId}/submit`,
      { method: "POST", body: { selected_option: selectedOption } }
    );
  },

  getMaterialSections(
    courseId: string,
    materialId: string
  ): Promise<MaterialSectionsResponse> {
    return httpRequest<MaterialSectionsResponse>(
      `/courses/${courseId}/learning/materials/${materialId}/sections`
    );
  },

  generateCheckpointSuggestions(
    courseId: string,
    materialId: string,
    payload: GenerateCheckpointSuggestionsRequest
  ): Promise<{ suggestions: CheckpointSuggestion[] }> {
    return httpRequest<{ suggestions: CheckpointSuggestion[] }>(
      `/courses/${courseId}/learning/materials/${materialId}/generate-checkpoint-suggestions`,
      { method: "POST", body: payload }
    );
  },

  batchCreateCheckpoints(
    courseId: string,
    materialId: string,
    checkpoints: CheckpointCreatePayload[]
  ): Promise<{ created_count: number; checkpoints: MaterialCheckpoint[] }> {
    return httpRequest<{ created_count: number; checkpoints: MaterialCheckpoint[] }>(
      `/courses/${courseId}/learning/materials/${materialId}/batch-checkpoints`,
      { method: "POST", body: { checkpoints } }
    );
  },

  suggestPageCheckpoint(
    courseId: string,
    materialId: string,
    pageIndex: number,
    payload: SuggestPageCheckpointRequest
  ): Promise<CheckpointSuggestion> {
    return httpRequest<CheckpointSuggestion>(
      `/courses/${courseId}/learning/materials/${materialId}/pages/${pageIndex}/suggest-checkpoint`,
      { method: "POST", body: payload }
    );
  },
};
