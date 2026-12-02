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
  SocraticConfidence,
  SocraticEvent,
  SocraticExercise,
  SocraticExerciseInput,
  SocraticSession,
  SocraticSubmissionPage,
  SocraticTurnInput,
} from "../../types/learning";
import { httpRawRequest, httpRequest } from "../httpClient";

type SocraticStart = { exercise_id: string };
type SocraticAction =
  | { action: "finish" }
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
          if (
            eventData.length &&
            (eventName === "accepted" ||
              eventName === "delta" ||
              eventName === "done" ||
              eventName === "error")
          ) {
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
    return httpRequest<SocraticExercise[]>(
      `/courses/${courseId}/learning/materials/${materialId}/socratic/exercises`,
      { signal }
    );
  },
  saveExercise(courseId: string, materialId: string, payload: SocraticExerciseInput, exerciseId?: string) {
    const base = `/courses/${courseId}/learning/materials/${materialId}/socratic/exercises`;
    return httpRequest<SocraticExercise>(exerciseId ? `${base}/${exerciseId}` : base, {
      method: exerciseId ? "PATCH" : "POST",
      body: payload,
    });
  },
  archiveExercise(courseId: string, materialId: string, exerciseId: string) {
    return httpRequest<void>(
      `/courses/${courseId}/learning/materials/${materialId}/socratic/exercises/${exerciseId}/archive`,
      { method: "POST" }
    );
  },
  listSubmissions(courseId: string, materialId: string, exerciseId: string, cursor?: string) {
    const query = new URLSearchParams();
    if (cursor) query.set("cursor", cursor);
    const url = `/courses/${courseId}/learning/materials/${materialId}/socratic/exercises/${exerciseId}/submissions`;
    return httpRequest<SocraticSubmissionPage>(cursor ? `${url}?${query}` : url);
  },
  startSession(courseId: string, materialId: string, payload: SocraticStart, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(
      `/courses/${courseId}/learning/materials/${materialId}/socratic/sessions`,
      { method: "POST", body: payload, signal }
    );
  },
  getSession(courseId: string, materialId: string, sessionId: string, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(
      `/courses/${courseId}/learning/materials/${materialId}/socratic/sessions/${sessionId}`,
      { signal }
    );
  },
  changeSession(courseId: string, materialId: string, sessionId: string, payload: SocraticAction, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(
      `/courses/${courseId}/learning/materials/${materialId}/socratic/sessions/${sessionId}`,
      { method: "PATCH", body: payload, signal }
    );
  },
  recoverSession(courseId: string, materialId: string, sessionId: string, signal?: AbortSignal) {
    return httpRequest<SocraticSession>(
      `/courses/${courseId}/learning/materials/${materialId}/socratic/sessions/${sessionId}/recover`,
      { method: "POST", signal }
    );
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
      `/courses/${courseId}/learning/materials/${materialId}/socratic/sessions/${sessionId}/stream`,
      { method: "POST", headers: { Accept: "text/event-stream" }, body: payload, signal }
    );
    await readSocraticStream(response, onEvent);
  },
};
