// A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { CheckCircle2, GitCommitHorizontal, ShieldAlert } from "lucide-react";
import type { SubmissionReviewDetailResponse } from "../../../../../types/assessment";

export const RepoAuditSummaryCard: React.FC<{
  audit: SubmissionReviewDetailResponse["repo_audit_data"];
}> = ({ audit }) => {
  if (!audit) return null;

  const nameChk = audit.repo_name_check;
  const struct = audit.required_structure;
  const naming = audit.file_naming;
  const junk = audit.junk_found || [];
  const commits = audit.commit_stats;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mm-display text-xs font-bold uppercase tracking-wide text-slate-800">
          Kiểm tra quy định Repo &amp; Commit
        </h3>
        {nameChk?.enabled && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              nameChk.passed ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
            }`}
          >
            {nameChk.passed ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
            Tên repo: {nameChk.repo_name}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 text-xs text-slate-700">
        {(struct?.present?.length || struct?.missing?.length) ? (
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold">Khung thư mục: </span>
            {struct.present.length > 0 && <span className="text-emerald-700">Đủ: {struct.present.join(", ")}. </span>}
            {struct.missing.length > 0 && <span className="text-rose-700">Thiếu: {struct.missing.join(", ")}.</span>}
          </div>
        ) : null}

        {naming && naming.convention !== "NONE" && (
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold">Đặt tên file ({naming.convention}): </span>
            {naming.violations.length === 0 ? (
              <span className="text-emerald-700">Đạt {naming.checked_count}/{naming.checked_count} file.</span>
            ) : (
              <span className="text-amber-800">Vi phạm ({naming.violations.length}): {naming.violations.slice(0, 5).join(", ")}</span>
            )}
          </div>
        )}

        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <span className="font-semibold">Mục rác / nhạy cảm: </span>
          {junk.length === 0 ? (
            <span className="text-emerald-700">Không phát hiện.</span>
          ) : (
            <span className="text-rose-700">{junk.join(", ")}</span>
          )}
        </div>
      </div>

      {commits && commits.total_commits > 0 && (
        <div className="space-y-1.5 border-t border-slate-100 pt-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <GitCommitHorizontal className="h-3.5 w-3.5 text-sky-600" />
            Thống kê Commit ({commits.total_commits} commits)
          </div>
          {commits.authors.map((au) => (
            <div key={au.author} className="flex items-center justify-between rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
              <span className="font-medium text-slate-800">{au.author}</span>
              <span className="rounded bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                {au.commit_count} commits
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
