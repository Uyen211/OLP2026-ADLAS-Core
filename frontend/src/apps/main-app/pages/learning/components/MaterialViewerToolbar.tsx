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

import type { LearningMaterial } from "../../../../../types/learning";
import { isExternalHttpUrl } from "../hooks/useMaterialViewer";

const TYPE_LABELS: Record<LearningMaterial["material_type"], string> = {
  SLIDE: "Slide",
  PDF: "PDF",
  VIDEO: "Video",
  DOCUMENT: "Tài liệu",
};

interface HeaderProps {
  material: LearningMaterial;
  isCompleted: boolean;
  onClose: () => void;
}

export function MaterialViewerHeader({ material, isCompleted, onClose }: HeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
            {TYPE_LABELS[material.material_type]}
          </span>
          {material.lo_code && (
            <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              {material.lo_code}
            </span>
          )}
          <span className="text-xs text-slate-500">{material.est_duration_minutes} phút</span>
          {isCompleted && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              Đã hoàn thành
            </span>
          )}
        </div>
        <h2 className="mt-1 truncate text-base font-bold text-slate-900">{material.title}</h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng trình xem học liệu"
        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        Đóng
      </button>
    </div>
  );
}

interface FooterProps {
  material: LearningMaterial;
  isStudent: boolean;
  isCompleted: boolean;
  completing: boolean;
  downloading: boolean;
  canComplete: boolean;
  onDownload: () => void;
  onComplete: () => void;
  onClose: () => void;
}

export function MaterialViewerFooter({
  material,
  isStudent,
  isCompleted,
  completing,
  downloading,
  canComplete,
  onDownload,
  onComplete,
  onClose,
}: FooterProps) {
  const showDownload = Boolean(material.file_url && !isExternalHttpUrl(material.file_url));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
      <div className="flex items-center gap-2">
        {showDownload && (
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            {downloading ? "Đang tải..." : "Tải tệp gốc"}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        {isStudent && !isCompleted && (
          <button
            type="button"
            onClick={onComplete}
            disabled={completing || !canComplete}
            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {completing ? "Đang lưu..." : "Đánh dấu hoàn thành"}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
