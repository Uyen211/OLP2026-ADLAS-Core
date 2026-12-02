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
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import type { BloomLevel, LOResponse } from "../../../../types/course";
import type {
  QuestionBankResponse,
  QuestionResponse,
  QuestionType,
} from "../../../../types/examination";
import { FormField, mmInputClass } from "../../components/FormField";
import { MathCodeContent } from "../../components/MathCodeContent";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { BLOOM_OPTIONS } from "./examHelpers";
import { QuestionOptionsEditor } from "./components/QuestionOptionsEditor";
import { useQuestionForm } from "./hooks/useQuestionForm";

interface QuestionFormModalProps {
  open: boolean;
  courseId: string;
  banks: QuestionBankResponse[];
  learningObjectives: LOResponse[];
  editingQuestion?: QuestionResponse | null;
  defaultBankId?: string;
  onClose: () => void;
  onSaved: (question: QuestionResponse) => void;
}

export const QuestionFormModal: React.FC<QuestionFormModalProps> = ({
  open, courseId, banks, learningObjectives, editingQuestion, defaultBankId, onClose, onSaved,
}) => {
  const {
    bankId, setBankId, loId, setLoId, bloomLevel, setBloomLevel, questionType,
    defaultPoints, setDefaultPoints, questionText, setQuestionText, explanation, setExplanation,
    options, setOptions, showPreview, setShowPreview, loading, bannerError,
    handleToggleCorrect, handleTypeChange, handleAddOption, handleRemoveOption, handleSubmit,
  } = useQuestionForm({ open, courseId, banks, editingQuestion, defaultBankId, onClose, onSaved });

  return (
    <MmModal
      open={open}
      title={editingQuestion ? "Chỉnh sửa câu hỏi" : "Soạn câu hỏi mới"}
      subtitle="Hỗ trợ công thức Toán KaTeX ($...$, $$...$$) và khối mã nguồn (```...```)"
      maxWidthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <>
          <MmButton variant="secondary" onClick={onClose} disabled={loading}>
            Hủy bỏ
          </MmButton>
          <MmButton type="submit" form="question-form" variant="brand" loading={loading}>
            {editingQuestion ? "Lưu thay đổi" : "Tạo câu hỏi"}
          </MmButton>
        </>
      }
    >
      {bannerError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-3.5 py-2.5 text-mm-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-mm-ui text-sm">{bannerError}</span>
        </div>
      )}

      <form id="question-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Chương / Danh mục ngân hàng" htmlFor="q-bank" required>
            <select
              id="q-bank"
              value={bankId}
              onChange={(e) => setBankId(e.target.value)}
              className={mmInputClass(false)}
            >
              <option value="">-- Chọn danh mục --</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.category_name} ({b.question_count} câu)
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Chuẩn đầu ra (LO)" htmlFor="q-lo">
            <select
              id="q-lo"
              value={loId}
              onChange={(e) => setLoId(e.target.value)}
              className={mmInputClass(false)}
            >
              <option value="">Không gắn chuẩn đầu ra</option>
              {learningObjectives.map((lo) => (
                <option key={lo.id} value={lo.id}>
                  {lo.code} - {lo.description}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Mức độ Bloom" htmlFor="q-bloom" required>
            <select
              id="q-bloom"
              value={bloomLevel}
              onChange={(e) => setBloomLevel(e.target.value as BloomLevel)}
              className={mmInputClass(false)}
            >
              {BLOOM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Loại câu hỏi" htmlFor="q-type" required>
            <select
              id="q-type"
              value={questionType}
              onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
              className={mmInputClass(false)}
            >
              <option value="MULTIPLE_CHOICE">Trắc nghiệm 1 đáp án</option>
              <option value="MULTI_SELECT">Chọn nhiều đáp án</option>
              <option value="ESSAY">Tự luận (Essay)</option>
            </select>
          </FormField>

          <FormField label="Điểm mặc định" htmlFor="q-points" required>
            <input
              id="q-points"
              type="number"
              min={0.25}
              max={99.99}
              step="0.25"
              value={defaultPoints}
              onChange={(e) => setDefaultPoints(e.target.value)}
              className={mmInputClass(false)}
            />
          </FormField>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="q-text"
              className="font-mm-ui text-sm font-medium text-mm-heading"
            >
              Nội dung câu hỏi <span className="text-mm-danger">*</span>
            </label>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-mm-tag px-2.5 py-1 font-mm-ui text-xs font-medium text-mm-blue-hover hover:bg-mm-blue-light/20"
            >
              {showPreview ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>Ẩn xem trước</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Xem trước KaTeX / Code</span>
                </>
              )}
            </button>
          </div>
          <textarea
            id="q-text"
            rows={4}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Ví dụ: Độ phức tạp thời gian của thuật toán QuickSort trong trường hợp trung bình là $O(n \log n)$..."
            className={mmInputClass(false)}
          />
          {showPreview && questionText.trim() && (
            <div className="mt-2 rounded-mm-panel border border-mm-border bg-mm-divider/30 p-3.5">
              <p className="mb-1.5 font-mm-ui text-xs font-medium text-mm-text-muted">
                Xem trước hiển thị
              </p>
              <MathCodeContent content={questionText} />
            </div>
          )}
        </div>

        <QuestionOptionsEditor
          questionType={questionType}
          options={options}
          onToggleCorrect={handleToggleCorrect}
          onAddOption={handleAddOption}
          onRemoveOption={handleRemoveOption}
          onChangeText={(idx, val) =>
            setOptions((prev) => prev.map((item, i) => (i === idx ? { ...item, text: val } : item)))
          }
        />

        <FormField
          label="Lời giải thích đáp án (tùy chọn)"
          htmlFor="q-explanation"
          helper="Hiển thị cho sinh viên sau khi điểm được công bố theo chính sách đề thi"
        >
          <textarea
            id="q-explanation"
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Giải thích lý do đáp án đúng hoặc công thức tính toán..."
            className={mmInputClass(false)}
          />
        </FormField>
      </form>
    </MmModal>
  );
};
