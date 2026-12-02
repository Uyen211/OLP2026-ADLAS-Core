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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import React from "react";
import { Save } from "lucide-react";
import { clsx } from "clsx";
import type { RubricResponse, SubmissionReviewDetailResponse } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";
import { AIRubricProposalPanel } from "../AIRubricProposalPanel";

export const UnifiedGradingPanel: React.FC<{
  detail: SubmissionReviewDetailResponse;
  rubric: RubricResponse | null;
  score: string;
  setScore: (v: string) => void;
  feedback: string;
  setFeedback: (v: string) => void;
  rubricScores: Record<string, string>;
  dirty: boolean;
  setDirty: (v: boolean) => void;
  saving: boolean;
  gradebookLocked: boolean;
  onUpdateRubricScore: (criterionId: string, value: string) => void;
  onApplyAiGrade: (officialScore: number | null, acceptedScores: Record<string, number>) => void;
  onDiscardDraft: () => void;
  onSave: (advance: boolean) => void;
}> = ({
  detail, rubric, score, setScore, feedback, setFeedback, rubricScores,
  dirty, setDirty, saving, gradebookLocked, onUpdateRubricScore, onApplyAiGrade,
  onDiscardDraft, onSave,
}) => (
  <div>
    <div className="flex items-start justify-between gap-2">
      <div>
        <h2 className="font-mm-display text-sm font-bold text-slate-900">3 · Chấm điểm &amp; phản hồi</h2>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Rubric v{rubric?.version ?? detail.version} · {detail.is_late ? `đã trừ ${detail.late_penalty_applied} khi lưu` : "không có phạt trễ"}
        </p>
      </div>
      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800">Tổng {score || "—"}</span>
    </div>
    <div className="mt-3">
      <AIRubricProposalPanel
        submissionId={detail.submission_id}
        vivaRequired={detail.is_viva_required}
        vivaStatus={detail.viva_status}
        onOfficialGradeUpdated={onApplyAiGrade}
      />
    </div>
    {rubric?.exists && rubric.criteria.length > 0 ? (
      <div className="mt-4 space-y-3">
        {rubric.criteria.map((criterion) => (
          <div key={criterion.id} className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-900">{criterion.title}</h3>
                {criterion.description && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{criterion.description}</p>}
              </div>
              <span className="whitespace-nowrap text-[10px] font-medium text-slate-500">/ {criterion.max_points}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {criterion.rating_levels.map((level) => (
                <button
                  type="button"
                  key={level.level}
                  disabled={gradebookLocked}
                  onClick={() => onUpdateRubricScore(criterion.id, String(level.points))}
                  aria-pressed={rubricScores[criterion.id] === String(level.points)}
                  className={clsx(
                    "rounded-lg border px-2 py-1.5 text-left text-[10px] transition-colors",
                    rubricScores[criterion.id] === String(level.points)
                      ? "border-blue-500 bg-blue-50 text-blue-900"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-300",
                  )}
                >
                  <strong>{level.label || level.level} · {level.points}</strong>
                </button>
              ))}
            </div>
            <label className="mt-2 block text-[10px] font-medium text-slate-500">
              Điểm tiêu chí
              <input
                type="number"
                min="0"
                max={criterion.max_points}
                disabled={gradebookLocked}
                step="0.1"
                value={rubricScores[criterion.id] || ""}
                onChange={(e) => onUpdateRubricScore(criterion.id, e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </label>
          </div>
        ))}
      </div>
    ) : (
      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        Bài tập chưa có rubric; dùng điểm tổng và phản hồi thủ công.
      </div>
    )}
    {!(rubric?.exists && rubric.criteria.length > 0) && (
      <label className="mt-4 block text-xs font-semibold text-slate-700">
        Điểm tổng chính thức (trước phạt trễ)
        <input
          type="number"
          min="0"
          max={detail.max_points}
          disabled={gradebookLocked}
          step="0.1"
          value={score}
          onChange={(e) => { setScore(e.target.value); setDirty(true); }}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
        />
      </label>
    )}
    <label className="mt-3 block text-xs font-semibold text-slate-700">
      Nhận xét giảng viên
      <textarea
        rows={5}
        disabled={gradebookLocked}
        value={feedback}
        onChange={(e) => { setFeedback(e.target.value); setDirty(true); }}
        maxLength={4000}
        className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none"
        placeholder="Nhận xét cụ thể về điểm mạnh và nội dung cần cải thiện…"
      />
    </label>
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <MmButton variant="secondary" size="sm" disabled={!dirty || saving || gradebookLocked} onClick={onDiscardDraft}>Bỏ bản nháp</MmButton>
      <MmButton variant="primary" size="sm" loading={saving} disabled={gradebookLocked} onClick={() => onSave(false)}>
        <Save className="h-3.5 w-3.5" />Lưu điểm
      </MmButton>
      <MmButton variant="brand" size="sm" loading={saving} disabled={gradebookLocked} onClick={() => onSave(true)}>
        <Save className="h-3.5 w-3.5" />Lưu &amp; tiếp
      </MmButton>
    </div>
  </div>
);
