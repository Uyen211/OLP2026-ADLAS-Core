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
import { AlertTriangle, ArrowLeft, BookOpen, Check, CheckCircle2, Loader2, Pencil, Quote, Sparkles } from "lucide-react";
import type { LOResponse } from "../../../../../types/course";
import type { CheckpointSuggestion, DocumentSection } from "../../../../../types/learning";
import { BloomBadge } from "../../../components/BloomBadge";
import { MmButton } from "../../../components/MmButton";

interface Props {
  examLocked: boolean;
  loadingSections: boolean;
  scanError: string | null;
  sections: DocumentSection[];
  selectedSectionIds: number[];
  bloomDist: { REMEMBER: number; UNDERSTAND: number; APPLY: number };
  aiLoId: string;
  availableLos: LOResponse[];
  generatingAi: boolean;
  aiSuggestions: CheckpointSuggestion[];
  editingTempId: string | null;
  savingBatch: boolean;
  onBack: () => void;
  onToggleSection: (sectionId: number) => void;
  onBloomDistChange: (key: "REMEMBER" | "UNDERSTAND" | "APPLY", value: number) => void;
  onAiLoChange: (loId: string) => void;
  onGenerateBatch: () => void;
  onToggleEditTemp: (tempId: string | null) => void;
  onEditSuggestionText: (tempId: string, text: string) => void;
  onApproveSuggestion: (s: CheckpointSuggestion) => void;
  onApproveAll: () => void;
}

export const CheckpointAiSuggestPanel: React.FC<Props> = ({
  examLocked,
  loadingSections,
  scanError,
  sections,
  selectedSectionIds,
  bloomDist,
  aiLoId,
  availableLos,
  generatingAi,
  aiSuggestions,
  editingTempId,
  savingBatch,
  onBack,
  onToggleSection,
  onBloomDistChange,
  onAiLoChange,
  onGenerateBatch,
  onToggleEditTemp,
  onEditSuggestionText,
  onApproveSuggestion,
  onApproveAll,
}) => {
  const totalRequested = bloomDist.REMEMBER + bloomDist.UNDERSTAND + bloomDist.APPLY;
  const selectedWords = sections
    .filter((s) => selectedSectionIds.includes(s.section_id))
    .reduce((acc, s) => acc + s.word_count, 0);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between border-b border-mm-border pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại danh sách điểm dừng"
            className="inline-flex items-center gap-1 rounded-md border border-mm-border bg-mm-bg px-2.5 py-1 text-xs font-medium text-mm-heading hover:bg-mm-btn-secondary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Danh sách</span>
          </button>
          <h4 className="flex items-center gap-1.5 text-sm font-bold text-mm-heading">
            <Sparkles className="h-4 w-4 text-mm-blue-primary" />
            <span>Rải câu hỏi AI theo Ma trận Bloom</span>
          </h4>
        </div>
      </div>

      {loadingSections ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-xs text-mm-text-muted">
          <Loader2 className="h-6 w-6 animate-spin text-mm-blue-primary" />
          <span>Đang bóc tách phân đoạn tài liệu...</span>
        </div>
      ) : scanError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-mm-border bg-mm-warning-bg/50 p-6 text-center">
          <AlertTriangle className="h-7 w-7 text-mm-warning" />
          <p className="text-xs font-medium text-mm-heading">{scanError}</p>
          <MmButton variant="secondary" size="sm" onClick={onBack}>
            Quay lại
          </MmButton>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
          <div className="space-y-1.5 rounded-xl border border-mm-border bg-mm-bg p-3">
            <div className="flex items-center justify-between text-xs font-bold text-mm-heading">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-mm-blue-primary" />
                <span>Chọn phân đoạn ({selectedSectionIds.length}/{sections.length})</span>
              </span>
              <span className="font-normal text-mm-text-muted">{selectedWords} từ</span>
            </div>
            <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
              {sections.map((sec) => {
                const checked = selectedSectionIds.includes(sec.section_id);
                return (
                  <label
                    key={sec.section_id}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs transition-all duration-150 ${
                      checked
                        ? "border-mm-blue-primary bg-mm-blue-light/25"
                        : "border-mm-border bg-mm-surface hover:border-mm-blue-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleSection(sec.section_id)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-mm-border text-mm-blue-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 font-semibold text-mm-heading">
                        <span className="truncate">{sec.title}</span>
                        <span className="shrink-0 text-[10px] text-mm-text-muted">{sec.word_count} từ</span>
                      </div>
                      {sec.summary && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-mm-text-secondary">{sec.summary}</p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-mm-border bg-mm-surface p-3">
            <span className="block text-xs font-bold text-mm-heading">
              Ma trận tỉ lệ Bloom (Tổng: {totalRequested} câu)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "dist-remember", key: "REMEMBER", label: "Nhận biết" },
                  { id: "dist-understand", key: "UNDERSTAND", label: "Thông hiểu" },
                  { id: "dist-apply", key: "APPLY", label: "Vận dụng" },
                ] as const
              ).map((item) => (
                <div key={item.key} className="rounded-lg border border-mm-border bg-mm-bg p-2">
                  <label htmlFor={item.id} className="block text-[11px] font-semibold text-mm-text-secondary">
                    {item.label}
                  </label>
                  <input
                    id={item.id}
                    type="number"
                    min={0}
                    max={10}
                    value={bloomDist[item.key]}
                    onChange={(e) =>
                      onBloomDistChange(item.key, Math.max(0, Math.min(10, Number(e.target.value))))
                    }
                    className="mt-1 w-full rounded border border-mm-border bg-mm-surface px-2 py-1 text-center font-mono text-xs font-bold text-mm-heading focus:border-mm-blue-primary focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <select
                aria-label="Chọn chuẩn đầu ra cho câu hỏi AI"
                value={aiLoId}
                onChange={(e) => onAiLoChange(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-mm-border bg-mm-surface px-2.5 py-1.5 text-xs text-mm-heading focus:border-mm-blue-primary focus:outline-none"
              >
                <option value="">-- Không gắn LO --</option>
                {availableLos.map((lo) => (
                  <option key={lo.id} value={lo.id}>
                    {lo.code} - {lo.description}
                  </option>
                ))}
              </select>
              <MmButton
                type="button"
                variant="brand"
                size="sm"
                disabled={examLocked || generatingAi || selectedSectionIds.length === 0 || totalRequested < 1}
                onClick={onGenerateBatch}
              >
                {generatingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span>{generatingAi ? "Đang tạo..." : "Sinh câu hỏi"}</span>
              </MmButton>
            </div>
          </div>

          {aiSuggestions.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-mm-heading">
                  Gợi ý sẵn sàng duyệt ({aiSuggestions.length})
                </span>
                <MmButton type="button" variant="brand" size="sm" disabled={savingBatch} onClick={onApproveAll}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Duyệt Tất Cả ({aiSuggestions.length})</span>
                </MmButton>
              </div>

              {aiSuggestions.map((s) => {
                const isEditing = editingTempId === s.temp_id;
                return (
                  <div
                    key={s.temp_id}
                    className="space-y-2 rounded-xl border border-mm-border bg-mm-surface p-3 shadow-sm hover:border-mm-blue-400"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <BloomBadge level={s.bloom_level} />
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700">
                          Trang {s.citation_page}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleEditTemp(isEditing ? null : s.temp_id)}
                          className="inline-flex items-center gap-1 rounded border border-mm-border px-2 py-1 text-[11px] font-medium text-mm-heading hover:bg-mm-btn-secondary"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{isEditing ? "Xong" : "Sửa"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingBatch}
                          onClick={() => onApproveSuggestion(s)}
                          className="inline-flex items-center gap-1 rounded bg-mm-blue-primary px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-mm-blue-hover disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" />
                          <span>Duyệt</span>
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <textarea
                        value={s.question_text}
                        onChange={(e) => onEditSuggestionText(s.temp_id, e.target.value)}
                        rows={2}
                        className="w-full rounded border border-mm-blue-primary p-1.5 text-xs text-mm-heading"
                      />
                    ) : (
                      <p className="text-xs font-semibold text-mm-heading">{s.question_text}</p>
                    )}

                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {(["A", "B", "C", "D"] as const).map((k) => (
                        <div
                          key={k}
                          className={`rounded border px-2 py-1 text-[11px] ${
                            s.correct_option === k
                              ? "border-mm-success bg-mm-success-bg font-semibold text-mm-success"
                              : "border-mm-border bg-mm-bg text-mm-text-secondary"
                          }`}
                        >
                          <strong>{k}.</strong> {s.options[k]}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-start gap-1.5 rounded bg-mm-blue-light/25 px-2 py-1.5 text-[11px] text-mm-blue-deep">
                      <Quote className="mt-0.5 h-3 w-3 shrink-0 text-mm-blue-primary" />
                      <span>
                        <strong>{s.citation}:</strong> <em>"{s.evidence_quote}"</em>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
