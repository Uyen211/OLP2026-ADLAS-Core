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
import { Trash2, Plus, CheckCircle2 } from "lucide-react";
import { Badge, GlassSurfaceCard } from "../../../../../components/ui";
import type { ExtractedQuestionDraft, QuestionOption } from "../../../../../types/examination";

export interface StagingQuestionEditorProps {
  questions: ExtractedQuestionDraft[];
  onChange: (questions: ExtractedQuestionDraft[]) => void;
}

export const StagingQuestionEditor: React.FC<StagingQuestionEditorProps> = ({
  questions,
  onChange,
}) => {
  const handleUpdateField = (
    index: number,
    field: keyof ExtractedQuestionDraft,
    value: any
  ) => {
    const next = [...questions];
    next[index] = { ...next[index], [field]: value };
    onChange(next);
  };

  const handleDeleteQuestion = (index: number) => {
    const next = questions.filter((_, i) => i !== index);
    onChange(next);
  };

  const handleUpdateOption = (
    qIndex: number,
    optIndex: number,
    field: keyof QuestionOption,
    value: any
  ) => {
    const next = [...questions];
    const opts = [...next[qIndex].options];
    opts[optIndex] = { ...opts[optIndex], [field]: value };

    if (field === "is_correct") {
      const isMulti = next[qIndex].question_type === "MULTI_CHOICE";
      if (isMulti) {
        opts[optIndex] = { ...opts[optIndex], is_correct: Boolean(value) };
      } else {
        opts.forEach((o, i) => {
          o.is_correct = i === optIndex ? Boolean(value) : false;
        });
      }
      const correctKeys = opts.filter((o) => o.is_correct).map((o) => o.key);
      next[qIndex].correct_keys = correctKeys;
      next[qIndex].correct_key = correctKeys[0] || "";
    }

    next[qIndex].options = opts;
    onChange(next);
  };

  const handleAddOption = (qIndex: number) => {
    const next = [...questions];
    const opts = next[qIndex].options;
    const nextKey = String.fromCharCode(65 + opts.length); // A, B, C, D, E...
    next[qIndex].options = [
      ...opts,
      { key: nextKey, text: "", is_correct: false },
    ];
    onChange(next);
  };

  const handleDeleteOption = (qIndex: number, optIndex: number) => {
    const next = [...questions];
    if (next[qIndex].options.length <= 2) return; // Giữ tối thiểu 2 phương án
    next[qIndex].options = next[qIndex].options.filter((_, i) => i !== optIndex);
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-semibold text-[#475569] px-1">
        <span>Tổng cộng {questions.length} câu hỏi được trích xuất thành công</span>
        <span>Bạn có thể chỉnh sửa nội dung, đáp án trước khi lưu</span>
      </div>

      {questions.map((q, qIdx) => (
        <GlassSurfaceCard
          key={qIdx}
          variant="glass"
          padding="md"
          className="space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-sky-100 border border-sky-200 text-[#0284C7] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                {qIdx + 1}
              </span>
              <Badge
                variant={
                  q.difficulty === "easy"
                    ? "success"
                    : q.difficulty === "hard"
                    ? "danger"
                    : "warning"
                }
              >
                {q.difficulty === "easy" ? "Dễ" : q.difficulty === "hard" ? "Khó" : "Trung bình"}
              </Badge>
              <span className="text-xs text-[#64748B] font-mono tabular-nums">
                Độ tin cậy AI: {Math.round((q.confidence_score || 1) * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={q.question_type || "SINGLE_CHOICE"}
                onChange={(e) => handleUpdateField(qIdx, "question_type", e.target.value)}
                className="text-xs rounded-[10px] border border-slate-200 px-2.5 py-1 bg-white/90 font-semibold text-[#0F172A]"
              >
                <option value="SINGLE_CHOICE">1 đáp án</option>
                <option value="MULTI_CHOICE">Nhiều đáp án</option>
                <option value="ESSAY">Tự luận</option>
              </select>

              <select
                value={q.difficulty}
                onChange={(e) => handleUpdateField(qIdx, "difficulty", e.target.value)}
                className="text-xs rounded-[10px] border border-slate-200 px-2.5 py-1 bg-white/90 text-[#0F172A]"
              >
                <option value="easy">Dễ</option>
                <option value="medium">Trung bình</option>
                <option value="hard">Khó</option>
              </select>

              <button
                type="button"
                onClick={() => handleDeleteQuestion(qIdx)}
                className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                title="Xóa câu hỏi này"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Nội dung câu hỏi */}
          <div>
            <textarea
              rows={2}
              value={q.prompt}
              onChange={(e) => handleUpdateField(qIdx, "prompt", e.target.value)}
              placeholder="Nội dung câu hỏi..."
              className="w-full rounded-[12px] border border-slate-200 px-3 py-2 text-sm text-[#0F172A] bg-white/90 font-medium focus:border-[#0284C7] focus:outline-none"
            />
          </div>

          {/* Danh sách phương án trả lời hoặc Gợi ý Tự luận */}
          {q.question_type === "ESSAY" ? (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#7A4100]">Gợi ý đáp án / Thang chấm Tự luận:</label>
              <textarea
                rows={2}
                value={q.sample_answer || ""}
                onChange={(e) => handleUpdateField(qIdx, "sample_answer", e.target.value)}
                placeholder="Nhập đáp án mẫu hoặc các ý chính để chấm bài tự luận..."
                className="w-full rounded-xl border border-[#FFC22F]/60 px-3 py-2 text-xs text-[#0f2236] bg-[#FFFBEB]"
              />
            </div>
          ) : (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#0f2236]">
              Các phương án trả lời ({q.question_type === "MULTI_CHOICE" ? "Có thể chọn nhiều đáp án đúng" : "Chọn 1 đáp án đúng"}):
            </div>
            {q.options.map((opt, oIdx) => {
              const isCorrect =
                opt.is_correct ||
                opt.key === q.correct_key ||
                Boolean(q.correct_keys?.includes(opt.key));

              return (
                <div
                  key={oIdx}
                  className={`flex items-center gap-2 p-2 rounded-xl border transition-colors ${
                    isCorrect
                      ? "bg-[#ecfdf5] border-[#a7f3d0]"
                      : "bg-white border-[rgba(15,34,54,0.1)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleUpdateOption(qIdx, oIdx, "is_correct", !isCorrect)}
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                      isCorrect
                        ? "bg-[#15803d] text-white"
                        : "bg-[#eaf6fa] text-[#006699] hover:bg-[#7fbbdd]/40"
                    }`}
                    title={isCorrect ? "Đang là đáp án đúng" : "Bấm để chọn đáp án đúng"}
                  >
                    {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : opt.key}
                  </button>

                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => handleUpdateOption(qIdx, oIdx, "text", e.target.value)}
                    placeholder={`Nội dung phương án ${opt.key}...`}
                    className="flex-1 text-sm bg-transparent border-none focus:outline-none text-[#0f2236]"
                  />

                  {q.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteOption(qIdx, oIdx)}
                      className="p-1 text-[#4a5f75] hover:text-[#b91c1c]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            <div className="pt-1">
              <button
                type="button"
                onClick={() => handleAddOption(qIdx)}
                className="inline-flex items-center gap-1 text-xs text-[#0284C7] font-semibold hover:underline"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm phương án</span>
              </button>
            </div>
          </div>
          )}

          {/* Giải thích chi tiết */}
          <div>
            <input
              type="text"
              value={q.explanation || ""}
              onChange={(e) => handleUpdateField(qIdx, "explanation", e.target.value)}
              placeholder="Giải thích đáp án (tùy chọn)..."
              className="w-full text-xs text-[#475569] bg-transparent border-b border-slate-200 py-1 focus:outline-none focus:border-[#0284C7]"
            />
          </div>
        </GlassSurfaceCard>
      ))}
    </div>
  );
};
