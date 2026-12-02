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
import type { BloomLevel } from "../../../../../types/course";
import type { LoRowPreview } from "../../../../../types/reporting";
import { BloomBadge } from "../../../components/BloomBadge";
import { MmCard } from "../../../components/MmCard";

const VALID_BLOOM_LEVELS: ReadonlySet<BloomLevel> = new Set([
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
  "EVALUATE",
  "CREATE",
]);

function toBloomLevel(raw: string): BloomLevel {
  const upper = (raw || "").toUpperCase() as BloomLevel;
  return VALID_BLOOM_LEVELS.has(upper) ? upper : "UNDERSTAND";
}

function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return Number(value).toFixed(1);
}

interface ReportLoSummaryTableProps {
  loRows: LoRowPreview[];
}

export const ReportLoSummaryTable: React.FC<ReportLoSummaryTableProps> = ({ loRows }) => (
  <MmCard variant="standard" padding="none" className="overflow-hidden">
    <div className="border-b border-mm-divider px-6 py-4">
      <h2 className="font-mm-display text-lg font-semibold text-mm-heading">
        Sheet 2: Ho_So_Nang_Luc_LO
      </h2>
      <p className="font-mm-ui text-xs text-mm-text-secondary">
        Tổng hợp ánh xạ Chuẩn đầu ra (Learning Outcomes) với các tiêu chí Rubric đánh giá phục vụ kiểm định OBE
      </p>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full min-w-[700px] border-collapse text-left">
        <thead>
          <tr className="border-b border-mm-divider bg-mm-divider/35 font-mm-ui text-xs font-medium text-mm-text-secondary">
            <th className="px-5 py-3">Mã LO</th>
            <th className="px-5 py-3">Mô tả chuẩn đầu ra</th>
            <th className="px-5 py-3">Mức Bloom</th>
            <th className="px-5 py-3">Tiêu chí Rubric gắn kết</th>
            <th className="px-5 py-3 text-right">Tổng điểm tối đa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-mm-divider font-mm-ui text-sm">
          {loRows.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-6 py-10 text-center text-sm text-mm-text-muted">
                Chưa có chuẩn đầu ra (LO) nào được cấu hình cho môn học này.
              </td>
            </tr>
          ) : (
            loRows.map((lo) => (
              <tr key={lo.code} className="hover:bg-mm-divider/15">
                <td className="px-5 py-3.5 font-mm-mono text-xs font-semibold text-mm-heading">
                  {lo.code}
                </td>
                <td className="px-5 py-3.5 text-sm text-mm-heading">{lo.description}</td>
                <td className="px-5 py-3.5">
                  <BloomBadge level={toBloomLevel(lo.bloom_level)} />
                </td>
                <td className="px-5 py-3.5">
                  {lo.criterion_titles.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {lo.criterion_titles.map((title) => (
                        <span
                          key={title}
                          className="rounded-full bg-mm-btn-secondary px-2.5 py-0.5 text-xs text-mm-text-secondary"
                        >
                          {title}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-mm-text-muted">Chưa gắn tiêu chí Rubric</span>
                  )}
                </td>
                <td className="px-5 py-3.5 text-right font-mm-data text-sm font-semibold text-mm-heading">
                  {formatScore(lo.max_points)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </MmCard>
);
