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
  LearningMaterial,
  LearningModule,
  MaterialCheckpoint,
  MaterialCreatePayload,
  MaterialSectionsResponse,
  MaterialStructuredContent,
  MaterialUpdatePayload,
  MaterialUploadResult,
  ModuleCreatePayload,
  ModuleUpdatePayload,
  SocraticConfidence,
  SocraticEvent,
  SocraticExercise,
  SocraticExerciseInput,
  SocraticSession,
  SocraticSubmissionPage,
  SocraticTurnInput,
  SuggestPageCheckpointRequest,
} from "../types/learning";
import { httpDownloadBlob, httpFetchBlob, httpRawRequest, httpRequest } from "./httpClient";

export const learningService = {
  listModules(courseId: string): Promise<LearningModule[]> {
    return httpRequest<LearningModule[]>(`/courses/${courseId}/learning/modules`);
  },

  getModule(courseId: string, moduleId: string): Promise<LearningModule> {
    return httpRequest<LearningModule>(`/courses/${courseId}/learning/modules/${moduleId}`);
  },

  createModule(courseId: string, payload: ModuleCreatePayload): Promise<LearningModule> {
    return httpRequest<LearningModule>(`/courses/${courseId}/learning/modules`, {
      method: "POST",
      body: payload,
    });
  },

  updateModule(
    courseId: string,
    moduleId: string,
    payload: ModuleUpdatePayload
  ): Promise<LearningModule> {
    return httpRequest<LearningModule>(`/courses/${courseId}/learning/modules/${moduleId}`, {
      method: "PUT",
      body: payload,
    });
  },

  deleteModule(courseId: string, moduleId: string): Promise<void> {
    return httpRequest<void>(`/courses/${courseId}/learning/modules/${moduleId}`, {
      method: "DELETE",
    });
  },

  toggleModulePublish(
    courseId: string,
    moduleId: string,
    isPublished: boolean
  ): Promise<LearningModule> {
    return httpRequest<LearningModule>(`/courses/${courseId}/learning/modules/${moduleId}/publish`, {
      method: "PATCH",
      body: { is_published: isPublished },
    });
  },

  reorderModules(courseId: string, moduleIds: string[]): Promise<LearningModule[]> {
    return httpRequest<LearningModule[]>(`/courses/${courseId}/learning/modules/reorder`, {
      method: "PUT",
      body: { module_ids: moduleIds },
    });
  },

  createMaterial(
    courseId: string,
    moduleId: string,
    payload: MaterialCreatePayload
  ): Promise<LearningMaterial> {
    return httpRequest<LearningMaterial>(`/courses/${courseId}/learning/modules/${moduleId}/materials`, {
      method: "POST",
      body: payload,
    });
  },

  updateMaterial(
    courseId: string,
    materialId: string,
    payload: MaterialUpdatePayload
  ): Promise<LearningMaterial> {
    return httpRequest<LearningMaterial>(`/courses/${courseId}/learning/materials/${materialId}`, {
      method: "PUT",
      body: payload,
    });
  },

  deleteMaterial(courseId: string, materialId: string): Promise<void> {
    return httpRequest<void>(`/courses/${courseId}/learning/materials/${materialId}`, {
      method: "DELETE",
    });
  },

  toggleMaterialPublish(
    courseId: string,
    materialId: string,
    isPublished: boolean
  ): Promise<LearningMaterial> {
    return httpRequest<LearningMaterial>(
      `/courses/${courseId}/learning/materials/${materialId}/publish`,
      {
        method: "PATCH",
        body: { is_published: isPublished },
      }
    );
  },

  uploadMaterialFile(
    courseId: string,
    moduleId: string,
    file: File
  ): Promise<MaterialUploadResult> {
    const formData = new FormData();
    formData.append("file", file);
    return httpRequest<MaterialUploadResult>(
      `/courses/${courseId}/learning/modules/${moduleId}/materials/upload`,
      {
        method: "POST",
        formData,
      }
    );
  },

  downloadMaterialFile(courseId: string, materialId: string, filename: string): Promise<void> {
    return httpDownloadBlob(
      `/courses/${courseId}/learning/materials/${materialId}/download`,
      filename
    );
  },

  fetchMaterialPreviewBlob(
    courseId: string,
    materialId: string
  ): Promise<{ blob: Blob; contentType: string }> {
    return httpFetchBlob(`/courses/${courseId}/learning/materials/${materialId}/preview`);
  },

  getMaterialStructuredContent(
    courseId: string,
    materialId: string
  ): Promise<MaterialStructuredContent> {
    return httpRequest<MaterialStructuredContent>(
      `/courses/${courseId}/learning/materials/${materialId}/structured-content`
    );
  },

  fetchPageImageBlob(
    courseId: string,
    materialId: string,
    pageIndex: number
  ): Promise<{ blob: Blob; contentType: string }> {
    return httpFetchBlob(
      `/courses/${courseId}/learning/materials/${materialId}/pages/${pageIndex}/image`
    );
  },

  completeMaterial(courseId: string, materialId: string): Promise<{ status: string; material_id: string }> {
    return httpRequest<{ status: string; material_id: string }>(
      `/courses/${courseId}/learning/materials/${materialId}/complete`,
      { method: "POST" }
    );
  },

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

const socraticPath = (courseId: string, materialId: string) =>
  `/courses/${courseId}/learning/materials/${materialId}/socratic`;

type SocraticStart =
  | { exercise_id: string }
  | { section_index: number; selected_text: string };

type SocraticAction =
  | { action: "finish" | "discard" }
  | { action: "set_confidence"; confidence_level: SocraticConfidence };

async function readSocraticStream(
  response: Response,
  onEvent: (event: SocraticEvent) => void
) {
  if (!response.headers.get("content-type")?.includes("text/event-stream") || !response.body) {
    throw new Error("Không nhận được luồng phản hồi Socratic.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let eventName = "";
  let eventData: string[] = [];
  let finished = false;
  try {
    for (;;) {
      const chunk = await reader.read();
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      let delimiter = /\r\n|\r|\n/.exec(buffer);
      while (delimiter) {
        const end = delimiter.index + delimiter[0].length;
        if (!chunk.done && delimiter[0] === "\r" && end === buffer.length) break;
        const line = buffer.slice(0, delimiter.index);
        buffer = buffer.slice(end);
        if (line === "") {
          if (eventData.length && (
            eventName === "accepted" || eventName === "delta" ||
            eventName === "done" || eventName === "error"
          )) {
            const event = { event: eventName, data: JSON.parse(eventData.join("\n")) } as SocraticEvent;
            onEvent(event);
            if (event.event === "done" || event.event === "error") {
              finished = true;
              break;
            }
          }
          eventName = "";
          eventData = [];
        } else if (!line.startsWith(":")) {
          const colon = line.indexOf(":");
          const field = colon < 0 ? line : line.slice(0, colon);
          const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
          if (field === "event") eventName = value;
          if (field === "data") eventData.push(value);
        }
        delimiter = /\r\n|\r|\n/.exec(buffer);
      }
      if (finished || chunk.done) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }

  if (!finished) throw new Error("Luồng phản hồi đã ngắt. Có thể xem lại bài đã nộp.");
}

export const socraticService = {
  listExercises(courseId: string, materialId: string, signal?: AbortSignal) {
    return httpRequest<SocraticExercise[]>(`${socraticPath(courseId, materialId)}/exercises`, { signal });
  },
  saveExercise(courseId: string, materialId: string, payload: SocraticExerciseInput, exerciseId?: string) {
    const base = `${socraticPath(courseId, materialId)}/exercises`;
    return httpRequest<SocraticExercise>(exerciseId ? `${base}/${exerciseId}` : base, {
      method: exerciseId ? "PATCH" : "POST",
      body: payload,
    });
  },
  archiveExercise(courseId: string, materialId: string, exerciseId: string) {
    return httpRequest<void>(`${socraticPath(courseId, materialId)}/exercises/${exerciseId}/archive`, {
      method: "POST",
    });
  },
  listSubmissions(courseId: string, materialId: string, exerciseId: string, cursor?: string) {
    const query = new URLSearchParams();
    if (cursor) query.set("cursor", cursor);
    const url = `${socraticPath(courseId, materialId)}/exercises/${exerciseId}/submissions`;
    return httpRequest<SocraticSubmissionPage>(cursor ? `${url}?${query}` : url);
  },
  getSelectableText(courseId: string, materialId: string, section: number, signal?: AbortSignal) {
    return httpRequest<{ text: string }>(
      `${socraticPath(courseId, materialId)}/sections/${section}/selectable-text`,
      { signal }
    );
  },
  startSession(courseId: string, materialId: string, payload: SocraticStart, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(`${socraticPath(courseId, materialId)}/sessions`, {
      method: "POST",
      body: payload,
      signal,
    });
  },
  getSession(courseId: string, materialId: string, sessionId: string, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(`${socraticPath(courseId, materialId)}/sessions/${sessionId}`, {
      signal,
    });
  },
  changeSession(courseId: string, materialId: string, sessionId: string, payload: SocraticAction, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(`${socraticPath(courseId, materialId)}/sessions/${sessionId}`, {
      method: "PATCH",
      body: payload,
      signal,
    });
  },
  recoverSession(courseId: string, materialId: string, sessionId: string, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(`${socraticPath(courseId, materialId)}/sessions/${sessionId}/recover`, {
      method: "POST",
      signal,
    });
  },
  async submitTurn(
    courseId: string,
    materialId: string,
    sessionId: string,
    payload: SocraticTurnInput,
    onEvent: (event: SocraticEvent) => void,
    signal: AbortSignal
  ) {
    const response = await httpRawRequest(
      `${socraticPath(courseId, materialId)}/sessions/${sessionId}/stream`,
      { method: "POST", headers: { Accept: "text/event-stream" }, body: payload, signal }
    );
    await readSocraticStream(response, onEvent);
  },
};
