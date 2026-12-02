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

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../../../../services/httpClient";
import { socraticService } from "../../../../../services/learningService";
import type {
  SocraticConfidence,
  SocraticExercise,
  SocraticSession,
  SocraticTurnInput,
} from "../../../../../types/learning";

function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (v) => v.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Chưa thực hiện được yêu cầu. Vui lòng thử lại.";
}

function isRevisionConflict(problem: unknown): boolean {
  if (!(problem instanceof ApiError) || problem.code !== "E-SOC-CONFLICT") return false;
  const detail = problem.rawDetail;
  return Boolean(
    detail && typeof detail === "object" && "reason" in detail && detail.reason === "revision_changed"
  );
}

export function useSocraticDialogue(
  courseId: string,
  materialId: string,
  exercise?: SocraticExercise,
  sessionId?: string
) {
  const [session, setSession] = useState<SocraticSession | null>(null);
  const [draft, setDraft] = useState("");
  const [streamedText, setStreamedText] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const posting = useRef<AbortController | null>(null);
  const originalRequest = useRef<SocraticTurnInput | null>(null);

  const exerciseId = exercise?.id;
  const existingSessionId = sessionId ?? exercise?.session_id;
  const submitted = accepted || exercise?.submitted || Boolean(session?.turns.length);
  const pending = session?.state === "FEEDBACK_PENDING";
  const lastTurn = session?.turns[session.turns.length - 1];

  const reportError = useCallback((problem: unknown) => {
    if (problem instanceof ApiError && problem.code === "E-13") {
      setLocked(true);
      setStreamedText("");
    }
    setError(getErrorMessage(problem));
  }, []);

  useEffect(() => {
    if (!existingSessionId) return;
    const controller = new AbortController();
    socraticService
      .getSession(courseId, materialId, existingSessionId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setSession(result);
      })
      .catch((problem: unknown) => {
        if (!controller.signal.aborted) reportError(problem);
      });
    return () => controller.abort();
  }, [courseId, materialId, existingSessionId, reportError]);

  useEffect(() => () => posting.current?.abort(), []);

  const refreshSession = useCallback(
    async (id: string, signal: AbortSignal) => {
      let result = await socraticService.getSession(courseId, materialId, id, signal);
      const latest = result.turns[result.turns.length - 1];
      if (
        result.state === "FEEDBACK_PENDING" &&
        latest &&
        Date.now() - Date.parse(latest.submitted_at) >= 30_000
      ) {
        result = await socraticService.recoverSession(courseId, materialId, id, signal);
      }
      if (!signal.aborted) {
        setSession(result);
        setLocked(false);
        setStreamedText("");
      }
      return result;
    },
    [courseId, materialId]
  );

  useEffect(() => {
    if (busy || locked || !pending || !session?.id) return;
    const controller = new AbortController();
    const id = session.id;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const result = await refreshSession(id, controller.signal);
        if (result.state === "FEEDBACK_PENDING" && !controller.signal.aborted && ++attempts < 20) {
          timer = setTimeout(poll, 1500);
        }
      } catch (problem) {
        if (!controller.signal.aborted) reportError(problem);
      }
    }
    timer = setTimeout(poll, 1500);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [busy, locked, pending, refreshSession, reportError, session?.id]);

  async function submit() {
    if (posting.current || !draft.trim()) return;
    const controller = new AbortController();
    posting.current = controller;
    setBusy(true);
    setError(null);
    setAccepted(false);
    setStreamedText("");
    let current = session;
    let request: SocraticTurnInput | null = null;
    let gotAccepted = false;
    try {
      if (!current && exerciseId) {
        current = await socraticService.startSession(
          courseId,
          materialId,
          { exercise_id: exerciseId },
          controller.signal
        );
        setSession(current);
      }
      if (!current || controller.signal.aborted) return;
      if (current.state !== "AWAITING_INITIAL" && current.state !== "AWAITING_FOLLOW_UP") return;
      if (!session && exercise && current.exercise_revision !== exercise.revision) {
        setError("Đề đã thay đổi. Hãy đọc lại đề và xác nhận gửi câu trả lời.");
        return;
      }

      const message = draft.trim();
      const turnIndex = current.turns.length + 1;
      const previous = originalRequest.current;
      request =
        previous?.message === message &&
        previous.turn_index === turnIndex &&
        previous.exercise_revision === current.exercise_revision &&
        previous.source_revision === current.source_revision
          ? previous
          : {
              request_id: newRequestId(),
              turn_index: turnIndex,
              message,
              exercise_revision: current.exercise_revision,
              source_revision: current.source_revision,
            };
      originalRequest.current = request;
      await socraticService.submitTurn(
        courseId,
        materialId,
        current.id,
        request,
        (event) => {
          if (controller.signal.aborted) return;
          if (event.event === "accepted") {
            gotAccepted = true;
            setAccepted(true);
            setDraft("");
            setSession((prev) =>
              prev && {
                ...prev,
                state: "FEEDBACK_PENDING",
                turns: prev.turns.some((t) => t.turn_index === turnIndex)
                  ? prev.turns
                  : [
                      ...prev.turns,
                      {
                        id: event.data.turn_id,
                        turn_index: turnIndex,
                        student_message: message,
                        submitted_at: event.data.submitted_at,
                        response_text: null,
                        responded_at: null,
                        feedback_status: "pending",
                      },
                    ],
              }
            );
          } else if (event.event === "delta" && typeof event.data.text === "string") {
            setStreamedText((value) => value + event.data.text);
          } else if (event.event === "error") {
            throw new ApiError({
              status: 409,
              code: event.data.code ?? "SOCRATIC_STREAM_ERROR",
              message: event.data.message,
            });
          }
        },
        controller.signal
      );
      await refreshSession(current.id, controller.signal);
      originalRequest.current = null;
    } catch (problem) {
      if (controller.signal.aborted) return;
      reportError(problem);
      if (!current || (problem instanceof ApiError && problem.code === "E-13")) return;
      try {
        const restored = await refreshSession(current.id, controller.signal);
        if (
          request &&
          restored.turns.some(
            (t) => t.turn_index === request?.turn_index && t.student_message === request.message
          )
        ) {
          setDraft("");
          originalRequest.current = null;
        } else if (!gotAccepted && isRevisionConflict(problem) && exerciseId && restored.turns.length === 0) {
          const revised = await socraticService.startSession(
            courseId,
            materialId,
            { exercise_id: exerciseId },
            controller.signal
          );
          if (!controller.signal.aborted) {
            setSession(revised);
            originalRequest.current = null;
            setError("Hãy kiểm tra đề hiện tại trước khi gửi lại. Bản nháp của bạn đã được giữ.");
          }
        }
      } catch (restoreError) {
        if (restoreError instanceof ApiError && restoreError.code === "E-13") {
          reportError(restoreError);
        }
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (posting.current === controller) posting.current = null;
    }
  }

  async function update(action: "finish" | "refresh" | "confidence", level?: SocraticConfidence) {
    const id = session?.id ?? existingSessionId;
    if ((!id && (action !== "refresh" || !exerciseId)) || posting.current) return;
    const controller = new AbortController();
    posting.current = controller;
    setError(null);
    setBusy(true);
    try {
      if (action === "refresh") {
        if (id) {
          await refreshSession(id, controller.signal);
        } else if (exerciseId) {
          const result = await socraticService.startSession(
            courseId,
            materialId,
            { exercise_id: exerciseId },
            controller.signal
          );
          if (!controller.signal.aborted) {
            setSession(result);
            setLocked(false);
          }
        }
      } else if (id) {
        if (action === "confidence" && !level) return;
        const result = await socraticService.changeSession(
          courseId,
          materialId,
          id,
          action === "confidence" && level
            ? { action: "set_confidence", confidence_level: level }
            : { action: "finish" },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setSession(result);
      }
    } catch (problem) {
      if (!controller.signal.aborted) reportError(problem);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (posting.current === controller) posting.current = null;
    }
  }

  return {
    session,
    draft,
    setDraft,
    streamedText,
    accepted,
    busy,
    locked,
    error,
    existingSessionId,
    submitted,
    pending,
    lastTurn,
    submit,
    update,
  };
}
