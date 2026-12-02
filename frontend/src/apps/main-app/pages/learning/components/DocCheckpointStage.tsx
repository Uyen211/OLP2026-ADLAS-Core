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
import { Loader2, Plus } from "lucide-react";
import type { MaterialCheckpoint, MaterialStructuredContent } from "../../../../../types/learning";
import { DocumentFilmstripTrack } from "../DocumentFilmstripTrack";
import { DocumentSectionsStage } from "../DocumentSectionsStage";
import { SlidePdfStage } from "../SlidePdfStage";

interface Props {
  courseId: string;
  materialId: string;
  structuredLoading: boolean;
  structuredContent: MaterialStructuredContent | null;
  currentPageIndex: number;
  checkpoints: MaterialCheckpoint[];
  sortedCheckpoints: MaterialCheckpoint[];
  selectedId: string | null;
  onChangePageIndex: (idx: number) => void;
  onAddAtSection: (sectionIndex: number) => void;
  onSelectCheckpoint: (chk: MaterialCheckpoint) => void;
  onMoveSectionCheckpoint: (checkpointId: string, newSectionIndex: number) => void;
  onEditCheckpoint: (chk: MaterialCheckpoint) => void;
  onDeleteCheckpoint: (checkpointId: string) => void;
}

export const DocCheckpointStage: React.FC<Props> = ({
  courseId,
  materialId,
  structuredLoading,
  structuredContent,
  currentPageIndex,
  checkpoints,
  sortedCheckpoints,
  selectedId,
  onChangePageIndex,
  onAddAtSection,
  onSelectCheckpoint,
  onMoveSectionCheckpoint,
  onEditCheckpoint,
  onDeleteCheckpoint,
}) => {
  return (
    <div className="flex flex-col justify-between gap-3 overflow-y-auto bg-mm-bg p-5 lg:col-span-7">
      {structuredLoading ? (
        <div className="flex flex-1 items-center justify-center text-sm text-mm-text-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-mm-brand" />
          Đang phân tích cấu trúc trang / slide tài liệu...
        </div>
      ) : structuredContent &&
        (structuredContent.content_kind === "PDF_PAGES" ||
          structuredContent.content_kind === "SLIDE_DECK") ? (
        <>
          <SlidePdfStage
            courseId={courseId}
            materialId={materialId}
            contentKind={structuredContent.content_kind}
            items={structuredContent.items}
            currentIndex={currentPageIndex}
            onChangeIndex={onChangePageIndex}
          />

          <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-white">
            <span className="text-xs text-slate-300">
              Đang xem{" "}
              <strong className="text-amber-400">
                {structuredContent.content_kind === "PDF_PAGES" ? "Trang" : "Slide"} {currentPageIndex}
              </strong>{" "}
              / {structuredContent.total_items}
            </span>
            <button
              type="button"
              onClick={() => onAddAtSection(currentPageIndex)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              <span>
                Thêm câu hỏi vào{" "}
                {structuredContent.content_kind === "PDF_PAGES" ? "Trang" : "Slide"} {currentPageIndex}
              </span>
            </button>
          </div>

          <DocumentFilmstripTrack
            items={structuredContent.items}
            currentIndex={currentPageIndex}
            checkpoints={checkpoints}
            selectedCheckpointId={selectedId}
            editable
            onSelectIndex={onChangePageIndex}
            onSelectCheckpoint={onSelectCheckpoint}
            onMoveCheckpoint={onMoveSectionCheckpoint}
          />
        </>
      ) : structuredContent && structuredContent.content_kind === "DOC_SECTIONS" ? (
        <DocumentSectionsStage
          items={structuredContent.items}
          checkpoints={sortedCheckpoints}
          editable
          selectedCheckpointId={selectedId}
          currentIndex={currentPageIndex}
          onSelectSection={onChangePageIndex}
          onAddAtSection={onAddAtSection}
          onSelectCheckpoint={onSelectCheckpoint}
          onEditCheckpoint={onEditCheckpoint}
          onDeleteCheckpoint={onDeleteCheckpoint}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-mm-border bg-mm-surface p-8 text-center text-xs text-mm-text-muted">
          <p className="font-medium text-mm-heading">
            Học liệu chưa có tệp nội dung xem trước (hoặc là liên kết ngoài).
          </p>
          <p className="mt-1">
            Bạn vẫn có thể thêm câu hỏi kiểm tra theo số Mục/Trang ở bảng bên phải.
          </p>
        </div>
      )}
    </div>
  );
};
