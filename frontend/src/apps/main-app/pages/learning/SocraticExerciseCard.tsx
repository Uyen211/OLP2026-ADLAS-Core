/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../../../services/httpClient";
import { socraticService } from "../../../../services/learningService";
import type {
  SocraticConfidence,
  SocraticExercise,
  SocraticSession,
  SocraticTurnInput,
} from "../../../../types/learning";
import { MathCodeContent } from "../../components/MathCodeContent";
import { MmButton } from "../../components/MmButton";

interface MaterialScope {
  courseId: string;
  materialId: string;
}

const confidenceOptions: { value: SocraticConfidence; label: string }[] = [
  { value: "GUESSING", label: "Chưa chắc chắn" },
  { value: "FAIRLY_CONFIDENT", label: "Tương đối hiểu" },
  { value: "VERY_CONFIDENT", label: "Rất tự tin" },
];

function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Chưa thực hiện được yêu cầu. Vui lòng thử lại.";
}

function isRevisionConflict(problem: unknown): boolean {
  if (!(problem instanceof ApiError) || problem.code !== "E-SOC-CONFLICT") return false;
  const detail = problem.rawDetail;
  return Boolean(detail && typeof detail === "object" && "reason" in detail && detail.reason === "revision_changed");
}

interface SocraticExerciseCardProps extends MaterialScope {
  exercise?: SocraticExercise;
  sessionId?: string;
  onDiscard?: () => void;
}

export function SocraticExerciseCard({
  courseId,
  materialId,
  exercise,
  sessionId,
  onDiscard,
}: SocraticExerciseCardProps) {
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
    socraticService.getSession(courseId, materialId, existingSessionId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setSession(result);
      })
      .catch((problem: unknown) => {
        if (!controller.signal.aborted) reportError(problem);
      });
    return () => controller.abort();
  }, [courseId, materialId, existingSessionId, reportError]);

  useEffect(() => () => posting.current?.abort(), []);

  const refreshSession = useCallback(async (id: string, signal: AbortSignal) => {
    let result = await socraticService.getSession(courseId, materialId, id, signal);
    const latest = result.turns[result.turns.length - 1];
    if (
      result.state === "FEEDBACK_PENDING" && latest &&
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
  }, [courseId, materialId]);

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
        current = await socraticService.startSession(courseId, materialId, { exercise_id: exerciseId }, controller.signal);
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
      request = previous?.message === message &&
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
        courseId, materialId, current.id, request, (event) => {
          if (controller.signal.aborted) return;
          if (event.event === "accepted") {
            gotAccepted = true;
            setAccepted(true);
            setDraft("");
            setSession((previous) => previous && ({
              ...previous,
              state: "FEEDBACK_PENDING",
              turns: previous.turns.some((turn) => turn.turn_index === turnIndex)
                ? previous.turns
                : [...previous.turns, {
                  id: event.data.turn_id,
                  turn_index: turnIndex,
                  student_message: message,
                  submitted_at: event.data.submitted_at,
                  response_text: null,
                  responded_at: null,
                  feedback_status: "pending",
                }],
            }));
          } else if (event.event === "delta" && typeof event.data.text === "string") {
            setStreamedText((value) => value + event.data.text);
          } else if (event.event === "error") {
            throw new ApiError({
              status: 409,
              code: event.data.code ?? "SOCRATIC_STREAM_ERROR",
              message: event.data.message,
            });
          }
        }, controller.signal
      );
      await refreshSession(current.id, controller.signal);
      originalRequest.current = null;
    } catch (problem) {
      if (controller.signal.aborted) return;
      reportError(problem);
      if (!current || (problem instanceof ApiError && problem.code === "E-13")) return;
      try {
        const restored = await refreshSession(current.id, controller.signal);
        if (request && restored.turns.some((turn) =>
          turn.turn_index === request?.turn_index && turn.student_message === request.message
        )) {
          setDraft("");
          originalRequest.current = null;
        } else if (!gotAccepted && isRevisionConflict(problem) && exerciseId && restored.turns.length === 0) {
          const revised = await socraticService.startSession(courseId, materialId, { exercise_id: exerciseId }, controller.signal);
          if (!controller.signal.aborted) {
            setSession(revised);
            originalRequest.current = null;
            setError("Hãy kiểm tra đề hiện tại trước khi gửi lại. Bản nháp của bạn đã được giữ.");
          }
        }
      } catch (restoreError) {
        if (restoreError instanceof ApiError && restoreError.code === "E-13") reportError(restoreError);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (posting.current === controller) posting.current = null;
    }
  }

  async function update(action: "finish" | "discard" | "refresh" | "confidence", level?: SocraticConfidence) {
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
          const result = await socraticService.startSession(courseId, materialId, { exercise_id: exerciseId }, controller.signal);
          if (!controller.signal.aborted) {
            setSession(result);
            setLocked(false);
          }
        }
      } else if (id) {
        if (action === "confidence" && !level) return;
        const result = await socraticService.changeSession(
          courseId, materialId, id,
          action === "confidence" && level
            ? { action: "set_confidence", confidence_level: level }
            : { action: action === "discard" ? "discard" : "finish" },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setSession(result);
        if (action === "discard") onDiscard?.();
      }
    } catch (problem) {
      if (!controller.signal.aborted) reportError(problem);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (posting.current === controller) posting.current = null;
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-indigo-200 bg-white p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold text-slate-900">
          {exercise ? "Câu hỏi vận dụng" : "Hỏi về đoạn này"}
        </h4>
        {exercise && <span className="text-xs font-medium text-indigo-800">{submitted ? "Đã nộp" : "Cần nộp"}</span>}
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {locked ? (
        <MmButton size="sm" variant="secondary" disabled={busy} onClick={() => void update("refresh")}>
          Kiểm tra lại sau khi thi
        </MmButton>
      ) : (
        <>
          {session?.selected_text && (
            <blockquote className="whitespace-pre-wrap border-l-2 border-indigo-300 pl-3 text-slate-600">
              {session.selected_text}
            </blockquote>
          )}
          {(session?.opening_text ?? exercise?.question_text) &&
            <MathCodeContent content={session?.opening_text ?? exercise?.question_text ?? ""} />}
          {session?.turns.map((turn) => (
            <div key={turn.id} className="space-y-2 border-t border-slate-200 pt-2">
              <div className="whitespace-pre-wrap break-words text-slate-800">{turn.student_message}</div>
              {turn.response_text && (
                <p className="whitespace-pre-wrap break-words rounded-md bg-indigo-50 p-2 text-indigo-950">{turn.response_text}</p>
              )}
            </div>
          ))}
          {streamedText && (
            <p className="whitespace-pre-wrap break-words rounded-md bg-indigo-50 p-2 text-indigo-950" aria-live="polite">{streamedText}</p>
          )}
          {((busy && accepted) || pending) && !streamedText && (
            <p role="status" className="text-slate-600">Đã nộp. Đang chờ lời gợi mở…</p>
          )}
          {pending && !busy && <MmButton size="sm" variant="secondary" onClick={() => void update("refresh")}>Tải lại trạng thái</MmButton>}

          {(!session && exercise && !existingSessionId || session?.state === "AWAITING_INITIAL" || session?.state === "AWAITING_FOLLOW_UP") && (
            <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
              <label className="block font-medium text-slate-800">
                {session?.state === "AWAITING_FOLLOW_UP" ? "Trả lời thêm" : "Câu trả lời và lý do"}
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  disabled={busy}
                  maxLength={1500}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <MmButton type="submit" size="sm" disabled={busy || !draft.trim()}>
                  {session?.state === "AWAITING_FOLLOW_UP" ? "Gửi bổ sung" : "Gửi câu trả lời"}
                </MmButton>
                {session?.state === "AWAITING_FOLLOW_UP" && (
                  <MmButton type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void update("finish")}>
                    Tiếp tục đọc
                  </MmButton>
                )}
                {!exercise && session?.state === "AWAITING_INITIAL" && (
                  <MmButton type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void update("discard")}>
                    Bỏ đoạn này
                  </MmButton>
                )}
              </div>
            </form>
          )}
          {!session && existingSessionId && !error && <p role="status" className="text-slate-600">Đang tải hội thoại…</p>}
          {!session && existingSessionId && error && <MmButton size="sm" variant="secondary" onClick={() => void update("refresh")}>Tải lại hội thoại</MmButton>}
          {session?.state === "CLOSED" && lastTurn && (
            <div className="space-y-2 border-t border-slate-200 pt-2">
              <p className="font-medium text-slate-800">Bạn tự tin đến mức nào? Có thể bỏ qua.</p>
              {session.confidence_level ? (
                <p className="text-slate-700">{confidenceOptions.find((option) => option.value === session.confidence_level)?.label}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {confidenceOptions.map((option) => (
                    <MmButton
                      key={option.value} size="sm" variant="secondary" disabled={busy}
                      onClick={() => void update("confidence", option.value)}
                    >
                      {option.label}
                    </MmButton>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

interface SocraticSelectionProps extends MaterialScope {
  sectionIndex: number;
  onSession: (sessionId: string) => void;
}

function conflictSessionId(problem: unknown): string | null {
  if (!(problem instanceof ApiError) || problem.status !== 409) return null;
  const detail = problem.rawDetail;
  if (!detail || typeof detail !== "object") return null;
  const found = "session_id" in detail ? detail.session_id :
    "current_session_id" in detail ? detail.current_session_id : null;
  return typeof found === "string" ? found : null;
}

export function SocraticSelection({ courseId, materialId, sectionIndex, onSession }: SocraticSelectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [selection, setSelection] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function loadText() {
    setExpanded(true);
    setError(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const result = await socraticService.getSelectableText(courseId, materialId, sectionIndex, controller.signal);
      if (!controller.signal.aborted) setText(result.text);
    } catch (problem) {
      if (!controller.signal.aborted) setError(getErrorMessage(problem));
    }
  }

  async function start() {
    if (starting || !selection.trim() || selection.length > 600) return;
    setStarting(true);
    setError(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const session = await socraticService.startSession(courseId, materialId, {
        section_index: sectionIndex,
        selected_text: selection.trim(),
      }, controller.signal);
      if (!controller.signal.aborted) onSession(session.id);
    } catch (problem) {
      if (controller.signal.aborted) return;
      const existingId = conflictSessionId(problem);
      if (existingId) onSession(existingId);
      setError(getErrorMessage(problem));
    } finally {
      if (!controller.signal.aborted) setStarting(false);
    }
  }

  return (
    <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <MmButton
        size="sm" variant="secondary" aria-expanded={expanded}
        onClick={() => {
          if (expanded) {
            request.current?.abort();
            setStarting(false);
            setExpanded(false);
          } else {
            void loadText();
          }
        }}
      >
        {expanded ? "Thu gọn đoạn văn" : "Luyện tập từ đoạn đang đọc"}
      </MmButton>
      {expanded && (
        <>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          {text === null && !error && <p role="status" className="text-slate-600">Đang tải văn bản…</p>}
          {text === "" && <p className="text-slate-600">Vị trí này chưa có lớp văn bản để chọn.</p>}
          {text && (
            <>
              <label className="block text-slate-800">
                Bôi đen đoạn bạn muốn luyện tập
                <textarea
                  readOnly value={text} rows={5}
                  onSelect={(event) => {
                    const field = event.currentTarget;
                    setSelection(field.value.slice(field.selectionStart, field.selectionEnd).trim());
                  }}
                  className="mt-1 w-full rounded-md border border-slate-200 p-2"
                />
              </label>
              {selection.length > 600 && <p className="text-rose-700">Chọn đoạn có tối đa 600 ký tự.</p>}
              <MmButton size="sm" disabled={!selection || selection.length > 600 || starting} onClick={() => void start()}>
                Hỏi về đoạn này
              </MmButton>
            </>
          )}
        </>
      )}
    </section>
  );
}
