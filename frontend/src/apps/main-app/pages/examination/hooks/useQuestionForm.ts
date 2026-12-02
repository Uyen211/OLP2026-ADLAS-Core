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

import { useEffect, useState } from "react";
import { examinationService } from "../../../../../services/examinationService";
import { ApiError } from "../../../../../services/httpClient";
import type { BloomLevel } from "../../../../../types/course";
import type { QuestionBankResponse, QuestionResponse, QuestionType } from "../../../../../types/examination";
import { showToast } from "../../../components/Toast";
import type { OptionDraft } from "../components/QuestionOptionsEditor";
import { toNumeric } from "../examHelpers";

const DEFAULT_KEYS = ["A", "B", "C", "D", "E", "F"];

export function useQuestionForm(params: {
  open: boolean;
  courseId: string;
  banks: QuestionBankResponse[];
  editingQuestion?: QuestionResponse | null;
  defaultBankId?: string;
  onClose: () => void;
  onSaved: (question: QuestionResponse) => void;
}) {
  const { open, courseId, banks, editingQuestion, defaultBankId, onClose, onSaved } = params;
  const [bankId, setBankId] = useState("");
  const [loId, setLoId] = useState("");
  const [bloomLevel, setBloomLevel] = useState<BloomLevel>("UNDERSTAND");
  const [questionType, setQuestionType] = useState<QuestionType>("MULTIPLE_CHOICE");
  const [defaultPoints, setDefaultPoints] = useState("1");
  const [questionText, setQuestionText] = useState("");
  const [explanation, setExplanation] = useState("");
  const [options, setOptions] = useState<OptionDraft[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingQuestion) {
      setBankId(editingQuestion.bank_id);
      setLoId(editingQuestion.lo_id ?? "");
      setBloomLevel(editingQuestion.bloom_level);
      setQuestionType(editingQuestion.question_type);
      setDefaultPoints(String(toNumeric(editingQuestion.default_points, 1)));
      setQuestionText(editingQuestion.question_text);
      setExplanation(editingQuestion.explanation ?? "");
      setOptions(editingQuestion.options.map((opt, idx) => ({
        key: opt.key || DEFAULT_KEYS[idx] || String(idx + 1),
        text: opt.text || "",
        is_correct: Boolean(opt.is_correct),
      })));
    } else {
      setBankId(defaultBankId || banks[0]?.id || "");
      setLoId("");
      setBloomLevel("UNDERSTAND");
      setQuestionType("MULTIPLE_CHOICE");
      setDefaultPoints("1");
      setQuestionText("");
      setExplanation("");
      setOptions([
        { key: "A", text: "", is_correct: true },
        { key: "B", text: "", is_correct: false },
        { key: "C", text: "", is_correct: false },
        { key: "D", text: "", is_correct: false },
      ]);
    }
    setShowPreview(false);
    setBannerError(null);
  }, [open, editingQuestion, banks, defaultBankId]);

  const handleToggleCorrect = (index: number) => {
    setOptions((prev) => prev.map((opt, idx) =>
      questionType === "MULTIPLE_CHOICE"
        ? { ...opt, is_correct: idx === index }
        : idx === index ? { ...opt, is_correct: !opt.is_correct } : opt
    ));
  };

  const handleTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === "MULTIPLE_CHOICE") {
      const keepIdx = Math.max(0, options.findIndex((o) => o.is_correct));
      setOptions((prev) => prev.map((opt, idx) => ({ ...opt, is_correct: idx === keepIdx })));
    }
  };

  const handleAddOption = () => {
    if (options.length >= 10) return;
    setOptions((prev) => [...prev, { key: DEFAULT_KEYS[options.length] || `P${options.length + 1}`, text: "", is_correct: false }]);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index).map((opt, idx) => ({ ...opt, key: DEFAULT_KEYS[idx] || opt.key })));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBannerError(null);
    if (!bankId) { setBannerError("Vui lòng chọn chương / danh mục ngân hàng câu hỏi."); return; }
    if (questionText.trim().length < 3) { setBannerError("Nội dung câu hỏi phải có ít nhất 3 ký tự."); return; }
    const pts = Number(defaultPoints);
    if (Number.isNaN(pts) || pts <= 0 || pts > 99.99) { setBannerError("Điểm mặc định phải lớn hơn 0 và nhỏ hơn hoặc bằng 99.99."); return; }
    const cleanedOptions = questionType === "ESSAY" ? [] : options.map((o) => ({
      key: o.key.trim().toUpperCase(), text: o.text.trim(), is_correct: o.is_correct,
    }));
    if (questionType !== "ESSAY") {
      if (cleanedOptions.length < 2) { setBannerError("Câu hỏi phải có ít nhất 2 phương án trả lời."); return; }
      if (cleanedOptions.some((o) => !o.text)) { setBannerError("Vui lòng nhập đầy đủ nội dung cho tất cả phương án trả lời."); return; }
      const correctCount = cleanedOptions.filter((o) => o.is_correct).length;
      if (questionType === "MULTIPLE_CHOICE" && correctCount !== 1) { setBannerError("Câu hỏi trắc nghiệm 1 đáp án phải có đúng 1 phương án đúng."); return; }
      if (questionType === "MULTI_SELECT" && correctCount < 1) { setBannerError("Câu hỏi chọn nhiều đáp án phải có ít nhất 1 phương án đúng."); return; }
    }
    setLoading(true);
    try {
      const payload = {
        bank_id: bankId, lo_id: loId || null, bloom_level: bloomLevel, question_text: questionText.trim(),
        question_type: questionType, default_points: pts, options: cleanedOptions, explanation: explanation.trim() || null,
      };
      const saved = editingQuestion
        ? await examinationService.updateQuestion(editingQuestion.id, payload)
        : await examinationService.createQuestion(courseId, payload);
      showToast("success", editingQuestion ? "Đã cập nhật câu hỏi trong ngân hàng." : "Đã thêm câu hỏi mới vào ngân hàng.");
      onSaved(saved);
      onClose();
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : "Không thể lưu câu hỏi. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return {
    bankId, setBankId, loId, setLoId, bloomLevel, setBloomLevel, questionType,
    defaultPoints, setDefaultPoints, questionText, setQuestionText, explanation, setExplanation,
    options, setOptions, showPreview, setShowPreview, loading, bannerError,
    handleToggleCorrect, handleTypeChange, handleAddOption, handleRemoveOption, handleSubmit,
  };
}
