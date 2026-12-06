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
import { GitBranch, Save } from "lucide-react";
import { httpRequest } from "../../../../../services/httpClient";

interface MilestoneOption {
  id: string;
  title: string;
}
import { MmButton } from "../../../components/MmButton";
import { showToast } from "../../../components/Toast";

interface RepoRulesState {
  enabled: boolean;
  repo_name_pattern: string;
  required_structure_text: string;
  file_naming_convention: "NONE" | "snake_case" | "kebab-case" | "camelCase" | "PascalCase" | "CUSTOM";
  file_naming_pattern: string;
}

const TOKEN_TO_REGEX: Record<string, string> = {
  "{MA_MON}": "[A-Za-z0-9]+",
  "{MSSV}": "[0-9]{6,12}",
  "{NHOM}": "nhom[0-9]{1,3}",
  "{TEN_BAI}": "[A-Za-z0-9_-]+",
};

const templateToRegex = (tpl: string): string | null => {
  const trimmed = tpl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("^")) return trimmed;
  let out = trimmed.replace(/[.*+?^${}()|[\]\\]/g, (ch) => (ch === "{" || ch === "}" ? ch : `\\${ch}`));
  for (const [token, rx] of Object.entries(TOKEN_TO_REGEX)) {
    out = out.split(token).join(rx);
  }
  return `^${out}$`;
};

const DEFAULT_RULES: RepoRulesState = {
  enabled: false,
  repo_name_pattern: "",
  required_structure_text: "README.md, src/",
  file_naming_convention: "NONE",
  file_naming_pattern: "",
};

export const RepoRulesConfigCard: React.FC<{
  assignmentId: string;
  milestones: MilestoneOption[];
}> = ({ assignmentId, milestones }) => {
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>(milestones[0]?.id ?? "");
  const [rules, setRules] = useState<RepoRulesState>(DEFAULT_RULES);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (milestones.length > 0 && !selectedMilestoneId) {
      setSelectedMilestoneId(milestones[0].id);
    }
  }, [milestones, selectedMilestoneId]);

  useEffect(() => {
    if (!assignmentId) return;
    const qs = milestones.length > 0 && selectedMilestoneId ? `?milestone_id=${selectedMilestoneId}` : "";
    setLoading(true);
    void httpRequest<{ repo_rules: Record<string, any> }>(`/assessments/assignments/${assignmentId}/repo-rules${qs}`)
      .then((res) => {
        const raw = res.repo_rules || {};
        setRules({
          enabled: raw.enabled ?? false,
          repo_name_pattern: raw.repo_name_pattern || "",
          required_structure_text: Array.isArray(raw.required_structure) ? raw.required_structure.join(", ") : "",
          file_naming_convention: raw.file_naming_convention || "NONE",
          file_naming_pattern: raw.file_naming_pattern || "",
        });
      })
      .catch(() => setRules(DEFAULT_RULES))
      .finally(() => setLoading(false));
  }, [assignmentId, milestones.length, selectedMilestoneId]);

  const handleSave = async () => {
    setSaving(true);
    const qs = milestones.length > 0 && selectedMilestoneId ? `?milestone_id=${selectedMilestoneId}` : "";
    const required_structure = rules.required_structure_text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await httpRequest(`/assessments/assignments/${assignmentId}/repo-rules${qs}`, {
        method: "PUT",
        body: {
          enabled: rules.enabled,
          repo_name_pattern: templateToRegex(rules.repo_name_pattern),
          required_structure,
          file_naming_convention: rules.file_naming_convention,
          file_naming_pattern: rules.file_naming_convention === "CUSTOM" ? rules.file_naming_pattern.trim() || null : null,
        },
      });
      showToast("success", "Đã lưu quy định kiểm tra Repo GitHub.");
    } catch {
      showToast("error", "Không lưu được quy định kiểm tra Repo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-sky-600" />
          <h3 className="text-sm font-bold text-slate-900">Quy định kiểm tra Repo GitHub</h3>
        </div>
        {milestones.length > 0 && (
          <select
            aria-label="Chọn giai đoạn cấu hình Repo"
            value={selectedMilestoneId}
            onChange={(e) => setSelectedMilestoneId(e.target.value)}
            className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800"
          >
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                Giai đoạn: {m.title}
              </option>
            ))}
          </select>
        )}
      </div>

      <p className="mt-1 text-xs text-slate-500">
        Hệ thống tự động quét mục rác/nhạy cảm (.env, node_modules/, __pycache__/, dist/) và thống kê lịch sử commit khi sinh viên nộp link GitHub.
      </p>

      {loading ? (
        <div className="mt-3 text-xs text-slate-500">Đang tải cấu hình...</div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="block text-xs">
            <span className="font-semibold text-slate-700">Mẫu tên Repo</span>
            <input
              value={rules.repo_name_pattern}
              onChange={(e) => setRules((r) => ({ ...r, repo_name_pattern: e.target.value }))}
              placeholder="Ví dụ: {MA_MON}-{MSSV}-{TEN_BAI}"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[
                { label: "Mã môn", token: "{MA_MON}" },
                { label: "MSSV", token: "{MSSV}" },
                { label: "Nhóm", token: "{NHOM}" },
                { label: "Tên bài", token: "{TEN_BAI}" },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setRules((r) => ({
                      ...r,
                      repo_name_pattern: r.repo_name_pattern
                        ? `${r.repo_name_pattern}-${preset.token}`
                        : preset.token,
                    }))
                  }
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-sky-100 hover:text-sky-800"
                >
                  + {preset.label}
                </button>
              ))}
              {rules.repo_name_pattern && (
                <button
                  type="button"
                  onClick={() => setRules((r) => ({ ...r, repo_name_pattern: "" }))}
                  className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 hover:bg-rose-100"
                >
                  Xóa
                </button>
              )}
            </div>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700">Khung thư mục / file bắt buộc</span>
            <input
              value={rules.required_structure_text}
              onChange={(e) => setRules((r) => ({ ...r, required_structure_text: e.target.value }))}
              placeholder="README.md, src/, docs/"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-slate-700">Quy chuẩn đặt tên file</span>
            <select
              value={rules.file_naming_convention}
              onChange={(e) =>
                setRules((r) => ({
                  ...r,
                  file_naming_convention: e.target.value as RepoRulesState["file_naming_convention"],
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="NONE">Không bắt buộc</option>
              <option value="snake_case">snake_case</option>
              <option value="kebab-case">kebab-case</option>
              <option value="camelCase">camelCase</option>
              <option value="PascalCase">PascalCase</option>
              <option value="CUSTOM">Mẫu tùy chỉnh / Tên cụ thể</option>
            </select>
          </label>
          {rules.file_naming_convention === "CUSTOM" && (
            <label className="block text-xs md:col-span-3">
              <span className="font-semibold text-slate-700">
                Tên file / Pattern tùy chỉnh (nhập tên cụ thể hoặc glob cách nhau dấu phẩy, hoặc regex bắt đầu bằng ^)
              </span>
              <input
                value={rules.file_naming_pattern}
                onChange={(e) => setRules((r) => ({ ...r, file_naming_pattern: e.target.value }))}
                placeholder="Ví dụ: main.py, *_service.py  hoặc  ^bt[0-9]+_.*\.py$"
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </label>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={rules.enabled}
            onChange={(e) => setRules((r) => ({ ...r, enabled: e.target.checked }))}
          />
          Bật kiểm tra quy chuẩn cho {milestones.length > 0 ? "giai đoạn này" : "bài tập này"}
        </label>
        <MmButton size="sm" onClick={handleSave} disabled={saving}>
          <Save className="mr-1.5 h-3.5 w-3.5" />
          {saving ? "Đang lưu..." : "Lưu quy định Repo"}
        </MmButton>
      </div>
    </div>
  );
};
