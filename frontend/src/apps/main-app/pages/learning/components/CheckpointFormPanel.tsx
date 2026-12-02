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

import React from "react";
import { ArrowLeft, CheckCircle2, Loader2, Plus, Sparkles } from "lucide-react";
import type { LOResponse } from "../../../../../types/course";
import type { LearningMaterial } from "../../../../../types/learning";
import { MmButton } from "../../../components/MmButton";
import { formatTimecode } from "../VideoTimelineTrack";

interface Props {
  material: LearningMaterial;
  isVideo: boolean;
  supportsAiDoc: boolean;
  examLocked: boolean;
  editingId: string | null;
  saving: boolean;
  suggestingPage: boolean;
  duration: number;
  stopTimeSeconds: number;
  sectionIndex: number;
  timeLimitSeconds: number;
  rewindSeconds: number;
  isBlocking: boolean;
  questionText: string;
  optA: string;
  optB: string;
  optC: string;
  optD: string;
  correctOption: string;
  bloomLevel: "REMEMBER" | "UNDERSTAND" | "APPLY";
  sourceCitation: string;
  loId: string;
  availableLos: LOResponse[];
  onStopTimeChange: (secs: number) => void;
  onTimeLimitChange: (secs: number) => void;
  onRewindChange: (secs: number) => void;
  onBlockingChange: (val: boolean) => void;
  onQuestionChange: (val: string) => void;
  onOptChange: (key: "A" | "B" | "C" | "D", val: string) => void;
  onCorrectOptionChange: (key: string) => void;
  onBloomChange: (val: "REMEMBER" | "UNDERSTAND" | "APPLY") => void;
  onCitationChange: (val: string) => void;
  onLoChange: (val: string) => void;
  onSuggestPage: () => void;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CheckpointFormPanel: React.FC<Props> = ({
  material,
  isVideo,
  supportsAiDoc,
  examLocked,
  editingId,
  saving,
  suggestingPage,
  duration,
  stopTimeSeconds,
  sectionIndex,
  timeLimitSeconds,
  rewindSeconds,
  isBlocking,
  questionText,
  optA,
  optB,
  optC,
  optD,
  correctOption,
  bloomLevel,
  sourceCitation,
  loId,
  availableLos,
  onStopTimeChange,
  onTimeLimitChange,
  onRewindChange,
  onBlockingChange,
  onQuestionChange,
  onOptChange,
  onCorrectOptionChange,
  onBloomChange,
  onCitationChange,
  onLoChange,
  onSuggestPage,
  onCancel,
  onSubmit,
}) => {
  const opts: { key: "A" | "B" | "C" | "D"; val: string }[] = [
    { key: "A", val: optA },
    { key: "B", val: optB },
    { key: "C", val: optC },
    { key: "D", val: optD },
  ];

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col justify-between gap-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-mm-border pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-md border border-mm-border bg-mm-bg px-2.5 py-1 text-xs font-medium text-mm-heading hover:bg-mm-surface-alt"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Danh sách</span>
            </button>
            <h4 className="text-sm font-bold text-mm-heading">
              {editingId ? "Cập nhật câu hỏi" : "Thêm câu hỏi mới"}
            </h4>
          </div>
        </div>

        {isVideo ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-mm-heading">
                Thời điểm dừng (giây)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={duration > 0 ? Math.floor(duration) : undefined}
                  value={stopTimeSeconds}
                  onChange={(e) => onStopTimeChange(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-mm-border bg-mm-surface px-3 py-2 font-mono text-sm font-semibold text-mm-heading focus:border-mm-brand focus:outline-none"
                />
                <span className="shrink-0 rounded-md bg-amber-500/15 px-2.5 py-2 font-mono text-xs font-bold text-amber-600">
                  {formatTimecode(stopTimeSeconds)}
                </span>
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-mm-heading">
                Thời gian trả lời (Video đếm ngược)
              </label>
              <select
                value={timeLimitSeconds}
                onChange={(e) => onTimeLimitChange(Number(e.target.value))}
                className="w-full rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-sm text-mm-heading focus:border-mm-brand focus:outline-none"
              >
                <option value={10}>10 giây (Mặc định)</option>
                <option value={15}>15 giây</option>
                <option value={20}>20 giây</option>
                <option value={30}>30 giây</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-mm-border bg-mm-bg/60 px-3.5 py-2">
              <span className="text-xs text-mm-text-muted">Vị trí chèn câu hỏi:</span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                  {material.material_type === "SLIDE"
                    ? `Slide ${sectionIndex}`
                    : material.material_type === "PDF"
                    ? `Trang ${sectionIndex}`
                    : `Mục ${sectionIndex}`}
                </span>
                {supportsAiDoc && (
                  <button
                    type="button"
                    disabled={suggestingPage || examLocked}
                    onClick={onSuggestPage}
                    aria-label={`AI gợi ý câu hỏi cho Trang ${sectionIndex}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-mm-blue-primary/30 bg-mm-blue-light/40 px-2.5 py-1 text-xs font-semibold text-mm-blue-active transition-all duration-150 hover:bg-mm-blue-light/70 disabled:opacity-50"
                  >
                    {suggestingPage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>{suggestingPage ? "Đang gợi ý..." : "AI gợi ý trang này"}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="checkpoint-bloom-select" className="mb-1 block text-xs font-semibold text-mm-heading">
                  Mức độ nhận thức (Bloom)
                </label>
                <select
                  id="checkpoint-bloom-select"
                  value={bloomLevel}
                  onChange={(e) => onBloomChange(e.target.value as "REMEMBER" | "UNDERSTAND" | "APPLY")}
                  className="w-full rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-xs font-medium text-mm-heading focus:border-mm-blue-primary focus:outline-none"
                >
                  <option value="REMEMBER">Nhận biết (Định nghĩa, khái niệm)</option>
                  <option value="UNDERSTAND">Thông hiểu (Nguyên lý, so sánh)</option>
                  <option value="APPLY">Vận dụng (Tình huống thực tế)</option>
                </select>
              </div>
              <div>
                <label htmlFor="checkpoint-lo-select" className="mb-1 block text-xs font-semibold text-mm-heading">
                  Chuẩn đầu ra (LO)
                </label>
                <select
                  id="checkpoint-lo-select"
                  value={loId}
                  onChange={(e) => onLoChange(e.target.value)}
                  className="w-full rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-xs font-medium text-mm-heading focus:border-mm-blue-primary focus:outline-none"
                >
                  <option value="">-- Không gắn LO --</option>
                  {availableLos.map((lo) => (
                    <option key={lo.id} value={lo.id}>
                      {lo.code} - {lo.description}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="checkpoint-citation-input" className="mb-1 block text-xs font-semibold text-mm-heading">
                Trích dẫn nguồn (tùy chọn)
              </label>
              <input
                id="checkpoint-citation-input"
                type="text"
                value={sourceCitation}
                onChange={(e) => onCitationChange(e.target.value)}
                placeholder={`VD: Trích từ Trang ${sectionIndex}, Đoạn 1...`}
                className="w-full rounded-lg border border-mm-border bg-mm-surface px-3 py-1.5 text-xs text-mm-text focus:border-mm-blue-primary focus:outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-mm-heading">Nội dung câu hỏi</label>
          <textarea
            rows={3}
            value={questionText}
            onChange={(e) => onQuestionChange(e.target.value)}
            placeholder="Nhập câu hỏi kiểm tra nhanh nhận thức của sinh viên..."
            className="w-full rounded-lg border border-mm-border bg-mm-surface px-3 py-2 text-sm text-mm-heading focus:border-mm-brand focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-mm-heading">
            Các phương án (Chọn nút tròn bên trái để đặt đáp án đúng)
          </label>
          {opts.map((item) => {
            const isCorrect = correctOption === item.key;
            return (
              <div
                key={item.key}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition-colors ${
                  isCorrect ? "border-emerald-500 bg-emerald-500/10" : "border-mm-border bg-mm-surface"
                }`}
              >
                <input
                  type="radio"
                  name="correctOption"
                  checked={isCorrect}
                  onChange={() => onCorrectOptionChange(item.key)}
                  className="h-4 w-4 accent-emerald-600"
                  title={`Chọn ${item.key} là đáp án đúng`}
                />
                <span className={`w-5 text-xs font-bold ${isCorrect ? "text-emerald-600" : "text-mm-heading"}`}>
                  {item.key}.
                </span>
                <input
                  type="text"
                  value={item.val}
                  onChange={(e) => onOptChange(item.key, e.target.value)}
                  placeholder={`Nhập nội dung phương án ${item.key}`}
                  className="flex-1 bg-transparent py-1 text-xs text-mm-heading focus:outline-none"
                />
                {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-mm-border bg-mm-bg p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-mm-heading">
            <input
              type="checkbox"
              checked={isBlocking}
              onChange={(e) => onBlockingChange(e.target.checked)}
              className="h-4 w-4 rounded accent-mm-brand"
            />
            <span>Bắt buộc vượt qua mới được mở khóa bài sau</span>
          </label>

          {isVideo && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-mm-heading">
              <span>Tua lùi khi sai:</span>
              <input
                type="number"
                min={0}
                max={60}
                value={rewindSeconds}
                onChange={(e) => onRewindChange(Math.max(0, Number(e.target.value)))}
                className="w-14 rounded-md border border-mm-border bg-mm-surface px-2 py-1 text-center font-mono text-xs text-mm-heading"
              />
              <span className="text-mm-text-muted">giây</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-mm-border pt-3">
        <MmButton type="button" variant="secondary" size="sm" onClick={onCancel}>
          Hủy
        </MmButton>
        <MmButton type="submit" variant="primary" size="sm" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          <span>{editingId ? "Lưu thay đổi" : "Lưu câu hỏi"}</span>
        </MmButton>
      </div>
    </form>
  );
};
