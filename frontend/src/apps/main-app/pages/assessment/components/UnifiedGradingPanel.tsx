// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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
  memberScores?: Record<string, string>;
  onUpdateMemberScore?: (studentId: string, value: string) => void;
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
  memberScores = {}, onUpdateMemberScore,
  dirty, setDirty, saving, gradebookLocked, onUpdateRubricScore, onApplyAiGrade,
  onDiscardDraft, onSave,
}) => {
  const isGroupSubmission = Boolean(
    detail.group_id && detail.group_beneficiary_snapshot && detail.group_beneficiary_snapshot.length > 0
  );
  return (
  <div>
    <div className="flex items-start justify-between gap-2">
      <div>
        <h2 className="font-mm-display text-sm font-bold text-slate-900">3 · Chấm điểm &amp; phản hồi</h2>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {rubric?.exists ? `Rubric v${rubric.version}` : `Phiên bản nộp v${detail.version}`} ·{" "}
          {detail.is_late
            ? `nộp trễ${detail.late_duration_text ? ` (${detail.late_duration_text})` : ""}`
            : "đúng hạn"}
        </p>
      </div>
      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
        {isGroupSubmission ? "Chấm riêng theo thành viên" : `Tổng ${score || "—"}`}
      </span>
    </div>
    <div className="mt-3">
      <AIRubricProposalPanel
        submissionId={detail.submission_id}
        vivaRequired={detail.is_viva_required}
        vivaStatus={detail.viva_status}
        onOfficialGradeUpdated={onApplyAiGrade}
        onUseAiFeedback={(text) => {
          setFeedback(text);
          setDirty(true);
        }}
        onApplyMemberScores={
          onUpdateMemberScore
            ? (scoresMap) => {
                for (const [sid, val] of Object.entries(scoresMap)) {
                  onUpdateMemberScore(sid, val);
                }
              }
            : undefined
        }
      />
    </div>
    {rubric?.exists && rubric.criteria.length > 0 && (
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
    )}
    {!(rubric?.exists && rubric.criteria.length > 0) && !isGroupSubmission && (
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
    {isGroupSubmission && onUpdateMemberScore && (
      <div className="mt-4 rounded-xl border border-[#7FBBDD] bg-[#F5FBFD] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-[#0F2236]">Điểm riêng từng thành viên nhóm (trước phạt trễ)</h3>
          <span className="text-[10px] text-[#4A5F75]">Chấm độc lập theo đóng góp &amp; Viva</span>
        </div>
        <div className="space-y-2">
          {detail.group_beneficiary_snapshot!.map((member, idx) => {
            const sid = String(member.student_id || "");
            const name = String(member.student_name || `Thành viên ${idx + 1}`);
            const viva = detail.group_viva_members?.find((v) => String(v.student_id) === sid);
            return (
              <div key={sid || idx} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">{name}</p>
                  {viva && (
                    <p className="text-[10px] text-slate-500">Viva: {viva.status}</p>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  max={detail.max_points}
                  step="0.1"
                  disabled={gradebookLocked}
                  value={memberScores[sid] ?? ""}
                  onChange={(e) => onUpdateMemberScore(sid, e.target.value)}
                  placeholder="Nhập điểm"
                  className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            );
          })}
        </div>
      </div>
    )}
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="sg-instructor-feedback" className="text-xs font-semibold text-slate-700">
          Nhận xét giảng viên (gửi cho sinh viên)
        </label>
        {feedback && !gradebookLocked && (
          <button
            type="button"
            onClick={() => { setFeedback(""); setDirty(true); }}
            className="text-[11px] font-medium text-rose-600 hover:underline"
          >
            Xóa hoàn toàn
          </button>
        )}
      </div>
      <textarea
        id="sg-instructor-feedback"
        rows={5}
        disabled={gradebookLocked}
        value={feedback}
        onChange={(e) => { setFeedback(e.target.value); setDirty(true); }}
        maxLength={4000}
        className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none"
        placeholder="Nhận xét cụ thể về điểm mạnh và nội dung cần cải thiện…"
      />
    </div>
    <div className="mt-4 flex flex-wrap justify-end gap-2">
      <MmButton variant="secondary" size="sm" disabled={!dirty || saving || gradebookLocked} onClick={onDiscardDraft}>Bỏ bản nháp</MmButton>
      <MmButton variant="brand" size="sm" loading={saving} disabled={gradebookLocked} onClick={() => onSave(false)}>
        <Save className="h-3.5 w-3.5" />Lưu &amp; Gửi cho sinh viên
      </MmButton>
    </div>
  </div>
  );
};
