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

import React from "react";
import { ArrowDown, ArrowUp, Edit3, Plus, Target, Trash2 } from "lucide-react";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import type { LOResponse } from "../../../../../types/course";
import { BloomBadge } from "../../../components/BloomBadge";

interface CourseLoSectionProps {
  learningObjectives: LOResponse[];
  canEdit: boolean;
  reordering: boolean;
  onAddLo: () => void;
  onMoveLo: (index: number, direction: -1 | 1) => void;
  onEditLo: (lo: LOResponse) => void;
  onDeleteLo: (lo: LOResponse) => void;
}

export const CourseLoSection: React.FC<CourseLoSectionProps> = ({
  learningObjectives,
  canEdit,
  reordering,
  onAddLo,
  onMoveLo,
  onEditLo,
  onDeleteLo,
}) => {
  return (
    <MmCard variant="standard" radius="card" padding="none">
      <div className="flex flex-col justify-between gap-3 border-b border-mm-divider px-6 py-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-mm-mid text-[24px] font-medium text-mm-heading">
            Danh mục Chuẩn đầu ra (LO)
          </h2>
          <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
            Quản lý các chuẩn đầu ra học phần theo thang nhận thức Bloom
          </p>
        </div>

        {canEdit && (
          <MmButton variant="brand" onClick={onAddLo}>
            <Plus className="h-4 w-4" />
            <span>Thêm chuẩn đầu ra</span>
          </MmButton>
        )}
      </div>

      {learningObjectives.length === 0 ? (
        <div className="p-12 text-center">
          <Target className="mx-auto mb-3 h-9 w-9 text-mm-text-muted" />
          <p className="font-mm-ui text-sm text-mm-text-secondary">
            Môn học chưa có chuẩn đầu ra nào. Cần ít nhất 1 LO trước khi xuất bản.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-mm-divider bg-mm-divider/40 font-mm-ui text-xs font-medium text-mm-text-secondary">
                <th className="px-6 py-3">STT</th>
                <th className="px-6 py-3">Mã LO</th>
                <th className="px-6 py-3">Tên chuẩn đầu ra</th>
                <th className="px-6 py-3">Mức Bloom</th>
                <th className="px-6 py-3">Trọng số (%)</th>
                {canEdit && <th className="px-6 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-mm-divider font-mm-ui text-sm">
              {learningObjectives.map((lo, idx) => (
                <tr key={lo.id} className="hover:bg-mm-divider/20">
                  <td className="px-6 py-3.5 font-mm-data text-xs text-mm-text-muted">{idx + 1}</td>
                  <td className="px-6 py-3.5 font-mm-mono text-xs font-medium text-mm-heading">
                    {lo.code}
                  </td>
                  <td className="px-6 py-3.5 text-mm-heading">
                    <p>{lo.description}</p>
                    {lo.detail_description && (
                      <p className="mt-0.5 text-xs text-mm-text-helper">{lo.detail_description}</p>
                    )}
                  </td>
                  <td className="px-6 py-3.5">
                    <BloomBadge level={lo.bloom_level} />
                  </td>
                  <td className="px-6 py-3.5 font-mm-data text-xs text-mm-text-secondary">
                    {lo.weight_percent !== null && lo.weight_percent !== undefined
                      ? `${lo.weight_percent}%`
                      : "—"}
                  </td>
                  {canEdit && (
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Di chuyển lên"
                          disabled={idx === 0 || reordering}
                          onClick={() => onMoveLo(idx, -1)}
                          className="rounded-mm-tag p-1.5 text-mm-text-secondary hover:bg-mm-divider disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Di chuyển xuống"
                          disabled={idx === learningObjectives.length - 1 || reordering}
                          onClick={() => onMoveLo(idx, 1)}
                          className="rounded-mm-tag p-1.5 text-mm-text-secondary hover:bg-mm-divider disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Chỉnh sửa"
                          onClick={() => onEditLo(lo)}
                          className="rounded-mm-tag p-1.5 text-mm-blue-hover hover:bg-mm-blue-light/30"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Xóa chuẩn đầu ra"
                          onClick={() => onDeleteLo(lo)}
                          className="rounded-mm-tag p-1.5 text-mm-danger hover:bg-mm-danger-bg"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </MmCard>
  );
};
