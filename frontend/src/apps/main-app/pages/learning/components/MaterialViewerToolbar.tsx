// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import { CheckCircle2, Clock, Download, FileText, X } from "lucide-react";
import { Badge, Button } from "../../../../../components/ui";
import type { LearningMaterial } from "../../../../../types/learning";
import { isExternalHttpUrl } from "../hooks/useMaterialViewer";

const TYPE_LABELS: Record<LearningMaterial["material_type"], string> = {
  SLIDE: "Slide bài giảng",
  PDF: "Tài liệu PDF",
  VIDEO: "Video bài giảng",
  DOCUMENT: "Tài liệu đọc",
};

interface HeaderProps {
  material: LearningMaterial;
  isCompleted: boolean;
  onClose: () => void;
}

export function MaterialViewerHeader({ material, isCompleted, onClose }: HeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[rgba(2,132,199,0.12)] bg-white/75 px-6 py-4 backdrop-blur-md">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary" icon={<FileText className="h-3 w-3" />}>
            {TYPE_LABELS[material.material_type]}
          </Badge>
          {material.lo_code && (
            <Badge variant="success">{material.lo_code}</Badge>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {material.est_duration_minutes} phút
          </span>
          {isCompleted && (
            <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
              Đã hoàn thành
            </Badge>
          )}
        </div>
        <h2 className="mt-1.5 truncate font-display text-lg font-bold text-[#0F172A]">
          {material.title}
        </h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng trình xem học liệu"
        title="Đóng trình xem học liệu (Esc)"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-[rgba(15,23,42,0.1)] bg-white/80 text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A]"
      >
        <X className="h-4 w-4" aria-hidden="true" />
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
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(2,132,199,0.12)] bg-white/75 px-6 py-3.5 backdrop-blur-md">
      <div className="flex items-center gap-3">
        {showDownload && (
          <Button
            variant="outline"
            size="sm"
            onClick={onDownload}
            loading={downloading}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            {downloading ? "Đang tải..." : "Tải tệp gốc"}
          </Button>
        )}
        <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
          <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#334155]">←/→</kbd>
          <span>hoặc</span>
          <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#334155]">PgUp/PgDn</kbd>
          <span>chuyển trang ·</span>
          <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#334155]">Home/End</kbd>
          <span>đầu/cuối ·</span>
          <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#334155]">Esc</kbd>
          <span>đóng</span>
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        {isStudent && !isCompleted && (
          <Button
            variant="primary"
            size="sm"
            onClick={onComplete}
            loading={completing}
            disabled={completing || !canComplete}
            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
          >
            {completing ? "Đang ghi nhận..." : "Đánh dấu hoàn thành"}
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={onClose}>
          Đóng
        </Button>
      </div>
    </div>
  );
}
