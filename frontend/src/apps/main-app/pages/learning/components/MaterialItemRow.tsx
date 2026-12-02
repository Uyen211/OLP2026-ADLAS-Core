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
import {
  BookmarkCheck,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  Presentation,
  Trash2,
} from "lucide-react";
import type { LOResponse } from "../../../../../types/course";
import type { LearningMaterial, MaterialType } from "../../../../../types/learning";
import { BloomBadge } from "../../../components/BloomBadge";
import { MmButton } from "../../../components/MmButton";

const MATERIAL_ICON: Record<MaterialType, React.ReactNode> = {
  SLIDE: <Presentation className="h-4 w-4 text-orange-500" />,
  PDF: <FileText className="h-4 w-4 text-red-500" />,
  VIDEO: <Film className="h-4 w-4 text-blue-500" />,
  DOCUMENT: <FileText className="h-4 w-4 text-emerald-500" />,
};

const MATERIAL_LABEL: Record<MaterialType, string> = {
  SLIDE: "Slide bài giảng",
  PDF: "Tài liệu PDF",
  VIDEO: "Video bài giảng",
  DOCUMENT: "Tài liệu",
};

export const OPEN_MATERIAL_LABEL: Record<MaterialType, string> = {
  SLIDE: "Mở slide",
  PDF: "Đọc tài liệu",
  VIDEO: "Xem video",
  DOCUMENT: "Đọc tài liệu",
};

interface Props {
  material: LearningMaterial;
  canEdit: boolean;
  isCompleted: boolean;
  matchingLo?: LOResponse;
  onView: (mat: LearningMaterial) => void;
  onDownload: (mat: LearningMaterial) => void;
  onTogglePublish: (mat: LearningMaterial) => void;
  onOpenCheckpoints: (mat: LearningMaterial) => void;
  onEdit: (mat: LearningMaterial) => void;
  onDelete: (mat: LearningMaterial) => void;
}

export const MaterialItemRow: React.FC<Props> = ({
  material,
  canEdit,
  isCompleted,
  matchingLo,
  onView,
  onDownload,
  onTogglePublish,
  onOpenCheckpoints,
  onEdit,
  onDelete,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 transition-colors hover:bg-mm-surface-alt/40">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-mm border border-mm-divider bg-mm-surface-alt">
          {MATERIAL_ICON[material.material_type] || <FileText className="h-4 w-4" />}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => material.file_url && onView(material)}
              className={`text-left font-mm-mid text-sm font-medium text-mm-heading ${
                material.file_url ? "cursor-pointer hover:text-mm-brand hover:underline" : "cursor-default"
              }`}
            >
              {material.title}
            </button>

            {material.is_mandatory && (
              <span className="rounded border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                Bắt buộc
              </span>
            )}

            {matchingLo && (
              <span className="flex items-center gap-1.5">
                <span className="font-mm-mono text-[11px] font-semibold text-mm-primary">
                  {matchingLo.code}
                </span>
                <BloomBadge level={matchingLo.bloom_level} />
              </span>
            )}

            {!material.is_published && (
              <span className="rounded border border-mm-divider bg-mm-surface-alt px-1.5 py-0.5 text-[11px] text-mm-text-muted">
                Ẩn
              </span>
            )}
          </div>

          <div className="mt-1 flex items-center gap-3 text-xs text-mm-text-muted">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {material.est_duration_minutes} phút
            </span>
            <span>•</span>
            <span>{MATERIAL_LABEL[material.material_type]}</span>
            {!canEdit && isCompleted && (
              <span className="font-medium text-emerald-800">Đã hoàn thành</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {material.file_url && (
          <>
            <MmButton variant="primary" size="sm" onClick={() => onView(material)}>
              <Eye className="h-3.5 w-3.5" />
              <span>{canEdit ? "Xem trước" : OPEN_MATERIAL_LABEL[material.material_type]}</span>
            </MmButton>
            <MmButton variant="secondary" size="sm" onClick={() => onDownload(material)}>
              <Download className="h-3.5 w-3.5" />
              <span>Tải về</span>
            </MmButton>
          </>
        )}

        {canEdit && (
          <>
            <MmButton
              variant="ghost"
              size="sm"
              onClick={() => onTogglePublish(material)}
              title={material.is_published ? "Ẩn học liệu" : "Công bố học liệu"}
            >
              {material.is_published ? (
                <Eye className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-mm-text-muted" />
              )}
            </MmButton>

            <MmButton
              variant="ghost"
              size="sm"
              onClick={() => onOpenCheckpoints(material)}
              title="Biên tập điểm dừng & Gợi ý câu hỏi AI"
            >
              <BookmarkCheck className="h-3.5 w-3.5 text-amber-500" />
            </MmButton>

            <MmButton variant="ghost" size="sm" onClick={() => onEdit(material)}>
              Sửa
            </MmButton>

            <MmButton
              variant="ghost"
              size="sm"
              className="text-mm-error hover:bg-mm-error-bg"
              onClick={() => onDelete(material)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </MmButton>
          </>
        )}
      </div>
    </div>
  );
};
