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
import { RefreshCw, Sparkles, Trash2 } from "lucide-react";
import type { ResultQuestionAnalysis } from "../../../../../types/examination";
import { MmButton } from "../../../components/MmButton";

export interface EssayProposalItem {
  suggested_score: number | null;
  strengths: string;
  gaps: string;
  rationale: string;
}

export const ExamEssayColumn: React.FC<{
  essays: ResultQuestionAnalysis[];
  essayScores: Record<string, number>;
  setEssayScores: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  essayFeedbacks: Record<string, string>;
  setEssayFeedbacks: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  proposals: Record<string, EssayProposalItem>;
  proposingAi: boolean;
  onRunAi: () => void;
}> = ({
  essays,
  essayScores,
  setEssayScores,
  essayFeedbacks,
  setEssayFeedbacks,
  proposals,
  proposingAi,
  onRunAi,
}) => (
  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
      <div>
        <h3 className="font-mm-display text-sm font-bold text-slate-900">
          Phần Tự luận ({essays.length} câu)
        </h3>
        <p className="text-[11px] text-slate-500">AI đề xuất điểm theo trọng số từng câu; giảng viên chỉnh sửa &amp; gửi SV</p>
      </div>
      {essays.length > 0 && (
        <MmButton size="sm" variant="primary" loading={proposingAi} onClick={onRunAi}>
          {Object.keys(proposals).length > 0 ? <RefreshCw className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{Object.keys(proposals).length > 0 ? "Chấm lại AI" : "AI chấm tự luận"}</span>
        </MmButton>
      )}
    </div>

    {essays.length === 0 ? (
      <p className="py-8 text-center text-xs text-slate-500">Đề thi này không có câu hỏi tự luận.</p>
    ) : (
      essays.map((q) => {
        const prop = proposals[q.attempt_question_id] || q.ai_essay_proposal || null;
        const fb = essayFeedbacks[q.attempt_question_id] ?? q.instructor_feedback ?? "";
        return (
          <div key={q.attempt_question_id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                Câu {q.question_order}: {q.question_text}
              </p>
              <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-0.5 font-mm-mono text-[11px] font-bold text-sky-900">
                Tối đa {q.default_points} điểm
              </span>
            </div>

            {q.explanation_snapshot && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-xs text-emerald-900">
                <strong>Đáp án mẫu GV:</strong> {q.explanation_snapshot}
              </div>
            )}

            <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-800 whitespace-pre-wrap">
              <strong>Bài làm SV:</strong> {q.essay_answer || "Chưa trả lời"}
            </div>

            {prop && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-indigo-950">
                    Đề xuất AI: {prop.suggested_score != null ? `${prop.suggested_score} / ${q.default_points} điểm` : "Chấm thủ công"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const text = [
                        prop.strengths && `Ý đúng: ${prop.strengths}`,
                        prop.gaps && `Thiếu sót: ${prop.gaps}`,
                        prop.rationale && `Nhận xét: ${prop.rationale}`,
                      ].filter(Boolean).join("\n");
                      setEssayFeedbacks((prev) => ({ ...prev, [q.attempt_question_id]: text }));
                      if (prop.suggested_score != null) {
                        setEssayScores((prev) => ({ ...prev, [q.attempt_question_id]: prop.suggested_score! }));
                      }
                    }}
                    className="rounded bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
                  >
                    Dùng điểm &amp; nhận xét AI để sửa
                  </button>
                </div>
                {prop.strengths && <p className="text-slate-700"><strong>Ý đúng:</strong> {prop.strengths}</p>}
                {prop.gaps && <p className="text-slate-700"><strong>Thiếu/Sai:</strong> {prop.gaps}</p>}
                {prop.rationale && <p className="text-slate-700"><strong>Căn cứ:</strong> {prop.rationale}</p>}
              </div>
            )}

            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-800">
                Điểm tự luận (0 – {q.default_points}):
              </label>
              <input
                type="number"
                min={0}
                max={Number(q.default_points)}
                step="0.25"
                value={essayScores[q.attempt_question_id] ?? 0}
                onChange={(e) =>
                  setEssayScores((prev) => ({ ...prev, [q.attempt_question_id]: Number(e.target.value) }))
                }
                className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mm-data text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Nhận xét gửi sinh viên</span>
                {fb && (
                  <button
                    type="button"
                    onClick={() => setEssayFeedbacks((prev) => ({ ...prev, [q.attempt_question_id]: "" }))}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" /> Xóa
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={fb}
                onChange={(e) => setEssayFeedbacks((prev) => ({ ...prev, [q.attempt_question_id]: e.target.value }))}
                placeholder="Nhập hoặc sửa nhận xét AI để gửi sinh viên..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-800"
              />
            </div>
          </div>
        );
      })
    )}
  </div>
);
