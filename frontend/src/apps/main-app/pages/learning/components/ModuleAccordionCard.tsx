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
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import type { LOResponse } from "../../../../../types/course";
import type { LearningMaterial, LearningModule } from "../../../../../types/learning";
import { MmButton } from "../../../components/MmButton";
import { MaterialItemRow } from "./MaterialItemRow";

const formatDateTime = (isoStr: string) => {
  try {
    return new Date(isoStr).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return isoStr;
  }
};

interface Props {
  module: LearningModule;
  index: number;
  totalModules: number;
  isExpanded: boolean;
  canEdit: boolean;
  availableLos: LOResponse[];
  completedMaterials: Record<string, boolean>;
  onToggleExpand: () => void;
  onReorder: (direction: -1 | 1) => void;
  onTogglePublish: () => void;
  onAddMaterial: () => void;
  onEditModule: () => void;
  onDeleteModule: () => void;
  onViewMaterial: (mat: LearningMaterial) => void;
  onDownloadMaterial: (mat: LearningMaterial) => void;
  onToggleMaterialPublish: (mat: LearningMaterial) => void;
  onOpenCheckpoints: (mat: LearningMaterial) => void;
  onEditMaterial: (mat: LearningMaterial) => void;
  onDeleteMaterial: (mat: LearningMaterial) => void;
}

export const ModuleAccordionCard: React.FC<Props> = ({
  module: mod,
  index,
  totalModules,
  isExpanded,
  canEdit,
  availableLos,
  completedMaterials,
  onToggleExpand,
  onReorder,
  onTogglePublish,
  onAddMaterial,
  onEditModule,
  onDeleteModule,
  onViewMaterial,
  onDownloadMaterial,
  onToggleMaterialPublish,
  onOpenCheckpoints,
  onEditMaterial,
  onDeleteMaterial,
}) => {
  const isLocked = mod.is_locked;

  return (
    <div className="overflow-hidden rounded-mm-lg border border-mm-divider bg-mm-surface transition-all">
      <div
        className={`flex select-none flex-wrap items-center justify-between gap-3 p-4 ${
          isLocked ? "bg-mm-surface-alt/70 opacity-90" : "bg-mm-surface"
        }`}
      >
        <div className="flex flex-1 cursor-pointer items-center gap-3" onClick={onToggleExpand}>
          <button
            type="button"
            className="p-1 text-mm-text-muted hover:text-mm-text-primary"
            aria-label={`${isExpanded ? "Thu gọn" : "Mở"} chương ${mod.title}`}
            aria-expanded={isExpanded}
          >
            {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </button>

          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-mm-divider bg-mm-surface-alt text-xs font-semibold text-mm-text-secondary">
            {mod.order_index}
          </span>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-mm-mid text-base font-semibold text-mm-heading">{mod.title}</h3>
              {isLocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600">
                  <Lock className="h-3 w-3" />
                  <span>Khóa</span>
                </span>
              )}
              {!mod.is_published && (
                <span className="inline-flex items-center rounded-full border border-mm-divider bg-mm-btn-secondary px-2.5 py-0.5 text-xs font-medium text-mm-text-secondary">
                  Bản nháp
                </span>
              )}
            </div>

            {isLocked && mod.lock_reason && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-amber-600">
                <AlertCircle className="h-3 w-3" />
                <span>{mod.lock_reason}</span>
              </p>
            )}

            {!isLocked && mod.prerequisite_title && (
              <p className="mt-0.5 text-xs text-mm-text-muted">
                Yêu cầu tiên quyết:{" "}
                <span className="font-medium text-mm-text-secondary">{mod.prerequisite_title}</span>
              </p>
            )}

            {mod.unlock_at && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-blue-600">
                <Clock className="h-3 w-3" />
                <span>Lịch mở khóa: {formatDateTime(mod.unlock_at)}</span>
              </p>
            )}
          </div>
        </div>

        {canEdit && (
          <div className="flex items-center gap-1">
            <MmButton
              variant="ghost"
              size="sm"
              disabled={index === 0}
              onClick={() => onReorder(-1)}
              title="Di chuyển lên trên"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </MmButton>
            <MmButton
              variant="ghost"
              size="sm"
              disabled={index === totalModules - 1}
              onClick={() => onReorder(1)}
              title="Di chuyển xuống dưới"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </MmButton>
            <MmButton
              variant="ghost"
              size="sm"
              onClick={onTogglePublish}
              title={mod.is_published ? "Chuyển về bản nháp" : "Xuất bản bài học"}
            >
              {mod.is_published ? (
                <Eye className="h-4 w-4 text-emerald-500" />
              ) : (
                <EyeOff className="h-4 w-4 text-mm-text-muted" />
              )}
            </MmButton>
            <MmButton variant="secondary" size="sm" onClick={onAddMaterial}>
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm học liệu</span>
            </MmButton>
            <MmButton variant="ghost" size="sm" onClick={onEditModule}>
              Sửa
            </MmButton>
            <MmButton
              variant="ghost"
              size="sm"
              className="text-mm-error hover:bg-mm-error-bg"
              onClick={onDeleteModule}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </MmButton>
          </div>
        )}
      </div>

      {isExpanded && (
        <div className="border-t border-mm-divider bg-mm-surface/50 p-4">
          {isLocked ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-mm-text-muted">
              <Lock className="h-4 w-4 text-amber-500" />
              <span>{mod.lock_reason || "Nội dung bài học đang tạm khóa đối với sinh viên."}</span>
            </div>
          ) : mod.materials.length === 0 ? (
            <div className="py-6 text-center text-sm text-mm-text-muted">
              Chưa có học liệu nào trong bài học này.{" "}
              {canEdit && (
                <button
                  type="button"
                  className="font-medium text-mm-brand underline hover:opacity-80"
                  onClick={onAddMaterial}
                >
                  Tải lên học liệu đầu tiên
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-mm-divider rounded-mm border border-mm-divider bg-mm-surface">
              {mod.materials.map((mat) => (
                <MaterialItemRow
                  key={mat.id}
                  material={mat}
                  canEdit={canEdit}
                  isCompleted={Boolean(completedMaterials[mat.id])}
                  matchingLo={availableLos.find((lo) => lo.id === mat.lo_id)}
                  onView={onViewMaterial}
                  onDownload={onDownloadMaterial}
                  onTogglePublish={onToggleMaterialPublish}
                  onOpenCheckpoints={onOpenCheckpoints}
                  onEdit={onEditMaterial}
                  onDelete={onDeleteMaterial}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
