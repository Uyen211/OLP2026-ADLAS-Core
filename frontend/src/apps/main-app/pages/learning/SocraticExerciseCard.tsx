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

import type { SocraticConfidence, SocraticExercise } from "../../../../types/learning";
import { MathCodeContent } from "../../components/MathCodeContent";
import { MmButton } from "../../components/MmButton";
import { useSocraticDialogue } from "./hooks/useSocraticDialogue";

const confidenceOptions: { value: SocraticConfidence; label: string }[] = [
  { value: "GUESSING", label: "Chưa chắc chắn" },
  { value: "FAIRLY_CONFIDENT", label: "Tương đối hiểu" },
  { value: "VERY_CONFIDENT", label: "Rất tự tin" },
];

interface SocraticExerciseCardProps {
  courseId: string;
  materialId: string;
  exercise?: SocraticExercise;
  sessionId?: string;
}

export function SocraticExerciseCard({
  courseId,
  materialId,
  exercise,
  sessionId,
}: SocraticExerciseCardProps) {
  const dlg = useSocraticDialogue(courseId, materialId, exercise, sessionId);
  const currentTurnNumber =
    dlg.session?.state === "CLOSED"
      ? Math.max(dlg.session.turns.length, 1)
      : Math.min((dlg.session?.turns.length ?? 0) + 1, 3);

  return (
    <section className="space-y-3 rounded-xl border border-indigo-200 bg-white p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-bold text-slate-900">Câu hỏi Socratic</h4>
          {exercise?.is_required && (
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              Bắt buộc
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-indigo-800">
          <span>Lượt {currentTurnNumber}/3</span>
          {exercise && <span>· {dlg.submitted ? "Đã nộp" : "Cần nộp"}</span>}
        </div>
      </div>
      {dlg.error && (
        <p role="alert" className="text-sm text-rose-700">
          {dlg.error}
        </p>
      )}
      {dlg.locked ? (
        <MmButton
          size="sm"
          variant="secondary"
          disabled={dlg.busy}
          onClick={() => void dlg.update("refresh")}
        >
          Kiểm tra lại sau khi thi
        </MmButton>
      ) : (
        <>
          {dlg.session?.selected_text && (
            <blockquote className="whitespace-pre-wrap border-l-2 border-indigo-300 pl-3 text-slate-600">
              {dlg.session.selected_text}
            </blockquote>
          )}
          {(dlg.session?.opening_text ?? exercise?.question_text) && (
            <MathCodeContent content={dlg.session?.opening_text ?? exercise?.question_text ?? ""} />
          )}
          {dlg.session?.turns.map((turn) => (
            <div key={turn.id} className="space-y-2 border-t border-slate-200 pt-2">
              <div className="whitespace-pre-wrap break-words text-slate-800">
                {turn.student_message}
              </div>
              {turn.response_text && (
                <p className="whitespace-pre-wrap break-words rounded-md bg-indigo-50 p-2 text-indigo-950">
                  {turn.response_text}
                </p>
              )}
            </div>
          ))}
          {dlg.streamedText && (
            <p
              className="whitespace-pre-wrap break-words rounded-md bg-indigo-50 p-2 text-indigo-950"
              aria-live="polite"
            >
              {dlg.streamedText}
            </p>
          )}
          {((dlg.busy && dlg.accepted) || dlg.pending) && !dlg.streamedText && (
            <p role="status" className="text-slate-600">
              Đã nộp. Đang chờ lời gợi mở…
            </p>
          )}
          {dlg.pending && !dlg.busy && (
            <MmButton size="sm" variant="secondary" onClick={() => void dlg.update("refresh")}>
              Tải lại trạng thái
            </MmButton>
          )}

          {((!dlg.session && exercise && !dlg.existingSessionId) ||
            dlg.session?.state === "AWAITING_INITIAL" ||
            dlg.session?.state === "AWAITING_FOLLOW_UP") && (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                void dlg.submit();
              }}
            >
              <label className="block font-medium text-slate-800">
                {dlg.session?.state === "AWAITING_FOLLOW_UP"
                  ? "Trả lời thêm"
                  : "Câu trả lời và lý do"}
                <textarea
                  value={dlg.draft}
                  onChange={(event) => dlg.setDraft(event.target.value)}
                  disabled={dlg.busy}
                  maxLength={1500}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <MmButton type="submit" size="sm" disabled={dlg.busy || !dlg.draft.trim()}>
                  {dlg.session?.state === "AWAITING_FOLLOW_UP" ? "Gửi bổ sung" : "Gửi câu trả lời"}
                </MmButton>
                {dlg.session?.state === "AWAITING_FOLLOW_UP" && (
                  <MmButton
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={dlg.busy}
                    onClick={() => void dlg.update("finish")}
                  >
                    Tiếp tục đọc
                  </MmButton>
                )}
              </div>
            </form>
          )}
          {!dlg.session && dlg.existingSessionId && !dlg.error && (
            <p role="status" className="text-slate-600">
              Đang tải hội thoại…
            </p>
          )}
          {!dlg.session && dlg.existingSessionId && dlg.error && (
            <MmButton size="sm" variant="secondary" onClick={() => void dlg.update("refresh")}>
              Tải lại hội thoại
            </MmButton>
          )}
          {dlg.session?.state === "CLOSED" && dlg.lastTurn && (
            <div className="space-y-2 border-t border-slate-200 pt-2">
              <p className="font-medium text-slate-800">
                Bạn tự tin đến mức nào? Có thể bỏ qua.
              </p>
              {dlg.session.confidence_level ? (
                <p className="text-slate-700">
                  {confidenceOptions.find((o) => o.value === dlg.session?.confidence_level)?.label}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {confidenceOptions.map((option) => (
                    <MmButton
                      key={option.value}
                      size="sm"
                      variant="secondary"
                      disabled={dlg.busy}
                      onClick={() => void dlg.update("confidence", option.value)}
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
