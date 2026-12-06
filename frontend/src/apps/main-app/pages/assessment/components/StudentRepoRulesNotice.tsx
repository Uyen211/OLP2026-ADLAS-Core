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

import React, { useEffect, useState } from "react";
import { GitBranch } from "lucide-react";
import { httpRequest } from "../../../../../services/httpClient";

export const StudentRepoRulesNotice: React.FC<{
  assignmentId: string;
  milestoneId?: string | null;
}> = ({ assignmentId, milestoneId }) => {
  const [rules, setRules] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    if (!assignmentId) return;
    const qs = milestoneId ? `?milestone_id=${milestoneId}` : "";
    void httpRequest<{ repo_rules: Record<string, any> }>(`/assessments/assignments/${assignmentId}/repo-rules${qs}`)
      .then((res) => setRules(res.repo_rules || null))
      .catch(() => setRules(null));
  }, [assignmentId, milestoneId]);

  if (!rules || !rules.enabled) return null;

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-slate-800 space-y-1.5">
      <div className="flex items-center gap-1.5 font-bold text-sky-900">
        <GitBranch className="h-4 w-4 text-sky-600" />
        <span>Quy định kiểm tra Repo GitHub (khi nộp link Git)</span>
      </div>
      {rules.repo_name_pattern && (
        <p><strong>Mẫu tên Repo:</strong> <code className="rounded bg-white px-1.5 py-0.5">{rules.repo_name_pattern}</code></p>
      )}
      {Array.isArray(rules.required_structure) && rules.required_structure.length > 0 && (
        <p><strong>Thư mục / file bắt buộc:</strong> {rules.required_structure.join(", ")}</p>
      )}
      {rules.file_naming_convention && rules.file_naming_convention !== "NONE" && (
        <p>
          <strong>Đặt tên file:</strong> {rules.file_naming_convention}
          {rules.file_naming_pattern ? ` (${rules.file_naming_pattern})` : ""}
        </p>
      )}
      <p className="text-[11px] text-slate-600">
        Lưu ý: Hệ thống tự động kiểm tra mục rác/nhạy cảm (.env, node_modules/, __pycache__/, dist/) và thống kê commit.
      </p>
    </div>
  );
};
