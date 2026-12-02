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

import { RefObject } from "react";
import { FileText, Mic, RotateCcw, X } from "lucide-react";

export type GradeSummaryItem = {
  column_id: string;
  title: string;
  group_name: string;
  item_type: string;
  item_id: string | null;
  max_points: number;
  is_muted: boolean;
  score: number | null;
  graded_at: string | null;
  has_feedback: boolean;
  has_rubric: boolean;
  has_viva: boolean;
  has_bloom: boolean;
  audio_url: string | null;
};

export type BloomGroupItem = {
  bloom_level: string;
  earned_points: number;
  max_points: number;
  question_count: number;
};

export type GradeDetail = {
  column_id: string;
  title: string;
  score: number | null;
  max_points: number;
  feedback: string | null;
  audio_url: string | null;
  rubric_items: Array<{
    title?: string;
    score?: number;
    max_points?: number;
    comment?: string;
  }>;
  viva_qa: Array<{
    index: number;
    question: string;
    answer: string | null;
  }>;
  bloom_status: "AVAILABLE" | "UNAVAILABLE" | "NOT_APPLICABLE";
  bloom_groups: BloomGroupItem[];
};

const BLOOM_LABELS: Record<string, string> = {
  REMEMBER: "Nhận biết",
  UNDERSTAND: "Thông hiểu",
  APPLY: "Vận dụng",
  ANALYZE: "Phân tích",
  EVALUATE: "Đánh giá",
  CREATE: "Sáng tạo",
};

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

interface GradeDetailSheetProps {
  selectedColumn: GradeSummaryItem;
  detail: GradeDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  audioFailed: boolean;
  audioKey: number;
  closeBtnRef: RefObject<HTMLButtonElement>;
  onClose: () => void;
  onRetryAudio: () => void;
  onAudioError: () => void;
}

export function GradeDetailSheet({
  selectedColumn,
  detail,
  detailLoading,
  detailError,
  audioFailed,
  audioKey,
  closeBtnRef,
  onClose,
  onRetryAudio,
  onAudioError,
}: GradeDetailSheetProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grade-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-default)] pb-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">{selectedColumn.group_name}</p>
            <h3 id="grade-detail-title" className="text-lg font-bold text-[var(--text-primary)]">
              {selectedColumn.title}
            </h3>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết điểm"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {detailLoading ? (
          <p className="py-6 text-sm text-[var(--text-muted)]">Đang tải chi tiết…</p>
        ) : detailError ? (
          <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{detailError}</div>
        ) : detail ? (
          <div className="mt-4 space-y-4 text-sm">
            <div className="rounded-xl bg-[var(--surface-tint)] p-3">
              <span className="text-[var(--text-muted)]">Điểm chính thức: </span>
              <strong className="text-base tabular-nums text-[var(--text-primary)]">
                {detail.score === null
                  ? "Chưa có điểm"
                  : `${decimal.format(detail.score)} / ${decimal.format(detail.max_points)}`}
              </strong>
            </div>

            <div>
              <h4 className="font-semibold text-[var(--text-primary)]">Nhận xét của Giảng viên</h4>
              <p className="mt-1 whitespace-pre-wrap text-[var(--text-secondary)]">
                {detail.feedback || "Giảng viên chưa để lại nhận xét văn bản."}
              </p>
            </div>

            {detail.audio_url && (
              <div className="rounded-xl border border-[var(--border-default)] p-3">
                <h4 className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Mic className="h-4 w-4" /> Tệp ghi âm nhận xét
                </h4>
                {audioFailed ? (
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-red-700">
                    <span>Không phát được tệp ghi âm.</span>
                    <button
                      type="button"
                      onClick={onRetryAudio}
                      className="inline-flex min-h-9 items-center gap-1 rounded border border-red-200 px-2.5 font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Thử lại
                    </button>
                  </div>
                ) : (
                  <audio
                    key={audioKey}
                    controls
                    src={detail.audio_url}
                    onError={onAudioError}
                    className="mt-2 w-full"
                  />
                )}
              </div>
            )}

            {detail.rubric_items.length > 0 && (
              <div>
                <h4 className="font-semibold text-[var(--text-primary)]">Chi tiết Rubric</h4>
                <ul className="mt-2 space-y-2">
                  {detail.rubric_items.map((r, idx) => (
                    <li key={idx} className="rounded-lg border border-[var(--border-default)] p-2.5">
                      <div className="flex justify-between gap-2 font-medium">
                        <span>{r.title || `Tiêu chí ${idx + 1}`}</span>
                        <span className="tabular-nums">
                          {r.score ?? "—"} / {r.max_points ?? "—"}
                        </span>
                      </div>
                      {r.comment && <p className="mt-1 text-xs text-[var(--text-muted)]">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.viva_qa.length > 0 && (
              <div>
                <h4 className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <FileText className="h-4 w-4" /> Biên bản Viva cá nhân
                </h4>
                <ul className="mt-2 space-y-2">
                  {detail.viva_qa.map((qa) => (
                    <li key={qa.index} className="rounded-lg border border-[var(--border-default)] p-2.5">
                      <p className="font-medium text-[var(--text-primary)]">
                        Câu {qa.index}: {qa.question}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {qa.answer || "Không có câu trả lời."}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.bloom_status !== "NOT_APPLICABLE" && (
              <div>
                <h4 className="font-semibold text-[var(--text-primary)]">Kết quả Quiz theo mức Bloom</h4>
                {detail.bloom_status === "UNAVAILABLE" ? (
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Chưa có dữ liệu theo Bloom cho lượt thi này.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {detail.bloom_groups.map((bg) => (
                      <li
                        key={bg.bloom_level}
                        className="flex items-center justify-between rounded-lg bg-[var(--surface-tint)] px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-[var(--text-primary)]">
                          {BLOOM_LABELS[bg.bloom_level] ?? bg.bloom_level} ({bg.question_count} câu)
                        </span>
                        <span className="font-semibold tabular-nums">
                          {decimal.format(bg.earned_points)} / {decimal.format(bg.max_points)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
