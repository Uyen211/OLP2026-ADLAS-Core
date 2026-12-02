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

import { AlertTriangle, CheckCircle2, Lightbulb, Lock, RotateCcw } from "lucide-react";
import type { MaterialCheckpoint } from "../../../../../types/learning";

interface VideoCheckpointPopupProps {
  checkpoint: MaterialCheckpoint;
  submitting: boolean;
  feedback: { type: "ok" | "err"; text: string } | null;
  failStreak: number;
  onSelectOption: (optKey: string) => void;
  onManualRewind: () => void;
}

export function VideoCheckpointPopup({
  checkpoint,
  submitting,
  feedback,
  failStreak,
  onSelectOption,
  onManualRewind,
}: VideoCheckpointPopupProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div
        className={`w-full max-w-lg rounded-2xl border bg-white p-6 shadow-2xl transition-all ${
          feedback?.type === "ok"
            ? "border-emerald-500 ring-4 ring-emerald-50"
            : feedback?.type === "err"
            ? "border-amber-500 ring-4 ring-amber-50"
            : "border-slate-200"
        }`}
      >
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200/80 px-3 py-1 text-xs font-semibold text-amber-700">
            <Lock className="h-3.5 w-3.5" />
            Điểm dừng kiểm tra nhận thức
          </span>
          {(checkpoint.stop_time_seconds ?? 0) > 0 && (
            <button
              type="button"
              disabled={submitting || feedback?.type === "ok"}
              onClick={onManualRewind}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" />
              Nghe lại đoạn trước
            </button>
          )}
        </div>

        <p className="mb-4 text-sm font-bold text-slate-900 leading-snug">
          {checkpoint.question_text}
        </p>

        <div className="grid grid-cols-1 gap-2">
          {Object.entries(checkpoint.options || {}).map(([key, val]) => (
            <button
              key={key}
              type="button"
              disabled={submitting || feedback?.type === "ok"}
              onClick={() => onSelectOption(key)}
              className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left text-xs font-medium text-slate-800 transition-all hover:border-blue-500 hover:bg-blue-50/50 hover:text-blue-900 disabled:opacity-60 shadow-none hover:shadow-xs"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white border border-slate-200 font-bold text-blue-600 text-[11px] shadow-2xs group-hover:border-blue-300">
                {key}
              </span>
              <span className="pt-0.5">{val}</span>
            </button>
          ))}
        </div>

        {failStreak >= 3 && (checkpoint.expected_concept || checkpoint.source_citation) && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <span className="font-semibold">Gợi ý trọng tâm: </span>
              <span>{checkpoint.expected_concept || checkpoint.source_citation}</span>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl p-3 text-xs font-medium ${
              feedback.type === "ok"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
