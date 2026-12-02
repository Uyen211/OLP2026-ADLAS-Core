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
import { BookmarkCheck, Loader2, Pencil, Plus, Quote, Sparkles, Trash2 } from "lucide-react";
import type { MaterialCheckpoint } from "../../../../../types/learning";
import { BloomBadge } from "../../../components/BloomBadge";
import { MmButton } from "../../../components/MmButton";
import { formatTimecode } from "../VideoTimelineTrack";

interface Props {
  isVideo: boolean;
  supportsAiDoc: boolean;
  loading: boolean;
  sortedCheckpoints: MaterialCheckpoint[];
  selectedId: string | null;
  currentTime: number;
  currentPageIndex: number;
  onOpenAiDistribute: () => void;
  onAddAtCurrentTime: () => void;
  onAddAtSection: (pageIndex: number) => void;
  onSelectCheckpoint: (chk: MaterialCheckpoint) => void;
  onEditCheckpoint: (chk: MaterialCheckpoint) => void;
  onDeleteCheckpoint: (checkpointId: string) => void;
}

export const CheckpointListSidebar: React.FC<Props> = ({
  isVideo,
  supportsAiDoc,
  loading,
  sortedCheckpoints,
  selectedId,
  currentTime,
  currentPageIndex,
  onOpenAiDistribute,
  onAddAtCurrentTime,
  onAddAtSection,
  onSelectCheckpoint,
  onEditCheckpoint,
  onDeleteCheckpoint,
}) => {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-mm-border pb-3">
        <div>
          <h4 className="text-sm font-bold text-mm-heading">
            Câu hỏi trong {isVideo ? "Video" : "Tài liệu"} ({sortedCheckpoints.length})
          </h4>
          <p className="text-[11px] text-mm-text-muted">
            {isVideo
              ? "Click vào một câu hỏi để nhảy tới đúng thời điểm dừng"
              : "Click vào câu hỏi để nhảy tới đúng Trang / Slide / Mục"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {supportsAiDoc && (
            <MmButton
              type="button"
              size="sm"
              variant="secondary"
              onClick={onOpenAiDistribute}
              aria-label="Rải câu hỏi tự động bằng AI theo ma trận Bloom"
            >
              <Sparkles className="h-3.5 w-3.5 text-mm-blue-primary" />
              <span>Rải câu hỏi AI</span>
            </MmButton>
          )}
          {isVideo ? (
            <MmButton type="button" size="sm" variant="primary" onClick={onAddAtCurrentTime}>
              <Plus className="h-3.5 w-3.5" />
              <span>Tại {formatTimecode(currentTime)}</span>
            </MmButton>
          ) : (
            <MmButton
              type="button"
              size="sm"
              variant="primary"
              onClick={() => onAddAtSection(currentPageIndex)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tại Mục/Trang {currentPageIndex}</span>
            </MmButton>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-mm-text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Đang tải danh sách câu hỏi...</span>
          </div>
        ) : sortedCheckpoints.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-mm-border bg-mm-bg p-8 text-center">
            <BookmarkCheck className="mb-2 h-8 w-8 text-mm-text-muted opacity-60" />
            <p className="text-xs font-medium text-mm-heading">Chưa có câu hỏi kiểm tra nào.</p>
            {isVideo && (
              <p className="mt-1 text-[11px] text-mm-text-muted">
                Hãy kéo thanh thời gian bên trái tới vị trí mong muốn rồi bấm nút{" "}
                <strong>+ Thêm câu hỏi</strong>.
              </p>
            )}
          </div>
        ) : (
          sortedCheckpoints.map((chk, idx) => {
            const isSelected = selectedId === chk.id;
            return (
              <div
                key={chk.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCheckpoint(chk)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectCheckpoint(chk);
                  }
                }}
                className={`group cursor-pointer rounded-xl border p-3.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-blue-primary ${
                  isSelected
                    ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/40"
                    : "border-mm-border bg-mm-surface hover:border-mm-blue-400 hover:bg-mm-bg"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 font-mono text-[11px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                        {isVideo
                          ? formatTimecode(chk.stop_time_seconds)
                          : `Mục ${chk.section_index ?? 1}`}
                      </span>
                      {chk.bloom_level && <BloomBadge level={chk.bloom_level} />}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          chk.is_blocking
                            ? "bg-rose-500/15 text-rose-600"
                            : "bg-sky-500/15 text-sky-600"
                        }`}
                      >
                        {chk.is_blocking ? "Bắt buộc" : "Tùy chọn"}
                      </span>
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        Đáp án: {chk.correct_option}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium leading-snug text-mm-heading">
                      {chk.question_text}
                    </p>
                    {chk.source_citation && (
                      <p className="mt-1.5 flex items-start gap-1 text-[11px] text-mm-text-secondary">
                        <Quote className="mt-0.5 h-3 w-3 shrink-0 text-mm-blue-primary" />
                        <span className="line-clamp-2 italic">{chk.source_citation}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onEditCheckpoint(chk)}
                      className="rounded-lg border border-mm-border bg-mm-surface p-1.5 text-mm-text-muted transition-colors hover:border-mm-brand hover:text-mm-brand"
                      title="Chỉnh sửa câu hỏi"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCheckpoint(chk.id)}
                      className="rounded-lg border border-mm-border bg-mm-surface p-1.5 text-mm-error transition-colors hover:border-mm-error hover:bg-mm-error-bg"
                      title="Xóa câu hỏi"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
