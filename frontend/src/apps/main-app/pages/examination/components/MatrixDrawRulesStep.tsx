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
import { Plus, Trash2 } from "lucide-react";
import type { BloomLevel, LOResponse } from "../../../../../types/course";
import type { QuestionBankResponse } from "../../../../../types/examination";
import { mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";
import { BLOOM_OPTIONS } from "../examHelpers";

export interface MatrixRowDraft {
  id: string;
  bank_id: string;
  bloom_level: BloomLevel | "";
  lo_id: string;
  count: number;
}

export const MatrixDrawRulesStep: React.FC<{
  rows: MatrixRowDraft[];
  setRows: React.Dispatch<React.SetStateAction<MatrixRowDraft[]>>;
  banks: QuestionBankResponse[];
  learningObjectives: LOResponse[];
  totalQuestions: number;
  countAvailableForRow: (row: MatrixRowDraft) => number;
  onAddRow: () => void;
  onRemoveRow: (id: string) => void;
}> = ({
  rows, setRows, banks, learningObjectives, totalQuestions, countAvailableForRow, onAddRow, onRemoveRow,
}) => (
  <div className="space-y-3">
    <div className="flex items-center justify-between">
      <div>
        <h3 className="font-mm-mid text-base font-medium text-mm-heading">
          Ma trận bốc câu hỏi ngẫu nhiên
        </h3>
        <p className="font-mm-ui text-xs text-mm-text-secondary">
          Tổng số câu sẽ bốc vào Snapshot: {totalQuestions} câu
        </p>
      </div>
      <MmButton variant="secondary" size="sm" onClick={onAddRow}>
        <Plus className="h-3.5 w-3.5" />
        <span>Thêm dòng ma trận</span>
      </MmButton>
    </div>

    <div className="space-y-2.5">
      {rows.map((row) => {
        const available = countAvailableForRow(row);
        const insufficient = row.count > available;
        return (
          <div key={row.id} className="grid grid-cols-1 gap-2.5 rounded-mm-panel border border-mm-border bg-mm-bg p-3 sm:grid-cols-12 sm:items-center">
            <div className="sm:col-span-4">
              <select
                aria-label="Chọn danh mục câu hỏi"
                value={row.bank_id}
                onChange={(e) => setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, bank_id: e.target.value } : r)))}
                className={mmInputClass(false)}
              >
                <option value="">-- Chọn chương --</option>
                {banks.map((b) => <option key={b.id} value={b.id}>{b.category_name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                aria-label="Lọc mức Bloom"
                value={row.bloom_level}
                onChange={(e) => setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, bloom_level: e.target.value as BloomLevel | "" } : r)))}
                className={mmInputClass(false)}
              >
                <option value="">Tất cả mức Bloom</option>
                {BLOOM_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <select
                aria-label="Lọc Chuẩn đầu ra"
                value={row.lo_id}
                onChange={(e) => setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, lo_id: e.target.value } : r)))}
                className={mmInputClass(false)}
              >
                <option value="">Mọi LO</option>
                {learningObjectives.map((lo) => <option key={lo.id} value={lo.id}>{lo.code}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                min={1}
                max={500}
                aria-label="Số lượng câu hỏi"
                value={row.count}
                onChange={(e) => setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, count: Number(e.target.value) } : r)))}
                className={mmInputClass(insufficient)}
              />
              <p className={`mt-0.5 font-mm-data text-[11px] ${insufficient ? "text-mm-danger" : "text-mm-text-muted"}`}>
                Khả dụng: {available}
              </p>
            </div>
            <div className="flex justify-end sm:col-span-1">
              {rows.length > 1 && (
                <button
                  type="button"
                  title="Xóa dòng ma trận"
                  onClick={() => onRemoveRow(row.id)}
                  className="rounded-mm-tag p-1.5 text-mm-text-muted hover:bg-mm-danger-bg hover:text-mm-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
