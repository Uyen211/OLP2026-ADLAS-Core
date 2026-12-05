// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useState } from "react";
import { UploadCloud, FileText, ArrowRight, ArrowLeft, Save, Sparkles, AlertCircle } from "lucide-react";
import { StepProgressRail, type StepItem } from "../../../../../design-system";
import { Button, GlassSurfaceCard } from "../../../../../components/ui";
import { StagingQuestionEditor } from "./StagingQuestionEditor";
import { examinationService } from "../../../../../services/examinationService";
import type {
  ExtractedQuestionDraft,
  QuestionBankResponse,
  QuestionFolderResponse,
} from "../../../../../types/examination";

export interface OneClickExtractorWizardProps {
  courseId: string;
  banks: QuestionBankResponse[];
  folders: QuestionFolderResponse[];
  onComplete: () => void;
  onCancel: () => void;
}

export const OneClickExtractorWizard: React.FC<OneClickExtractorWizardProps> = ({
  courseId,
  banks,
  folders,
  onComplete,
  onCancel,
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [inputMode, setInputMode] = useState<"upload" | "text">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");

  const [extractedQuestions, setExtractedQuestions] = useState<ExtractedQuestionDraft[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lưu cấu hình đích
  const [targetBankId, setTargetBankId] = useState<string>(banks[0]?.id || "");
  const [targetFolderId, setTargetFolderId] = useState<string>("");

  const steps: StepItem[] = [
    { id: 1, title: "Chọn nguồn tài liệu", description: "Tải tệp Word/PDF hoặc dán văn bản" },
    { id: 2, title: "Rà soát & Chỉnh sửa", description: "Kiểm tra câu hỏi và đáp án AI bóc tách" },
    { id: 3, title: "Lưu vào ngân hàng", description: "Chọn danh mục & thư mục lưu trữ" },
  ];

  const handleExtract = async () => {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      let preview;
      if (inputMode === "upload") {
        if (!selectedFile) {
          setErrorMsg("Vui lòng chọn một tệp DOCX hoặc PDF để trích xuất.");
          return;
        }
        preview = await examinationService.extractQuestionsFromUpload(courseId, selectedFile);
      } else {
        if (!rawText.trim()) {
          setErrorMsg("Vui lòng nhập hoặc dán nội dung văn bản câu hỏi.");
          return;
        }
        preview = await examinationService.extractQuestionsFromText(courseId, rawText.trim());
      }

      if (!preview.questions || preview.questions.length === 0) {
        setErrorMsg("Không tìm thấy câu hỏi trắc nghiệm hợp lệ nào trong nội dung.");
        return;
      }

      setExtractedQuestions(preview.questions);
      setCurrentStep(2);
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi trong quá trình trích xuất câu hỏi.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBatchSave = async () => {
    if (!targetBankId) {
      setErrorMsg("Vui lòng chọn ngân hàng câu hỏi đích.");
      return;
    }
    if (extractedQuestions.length === 0) {
      setErrorMsg("Không có câu hỏi nào để lưu.");
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      await examinationService.batchSaveQuestions(courseId, {
        bank_id: targetBankId,
        folder_id: targetFolderId ? targetFolderId : null,
        questions: extractedQuestions,
      });
      onComplete();
    } catch (err: any) {
      setErrorMsg(err?.message || "Không thể lưu câu hỏi vào ngân hàng.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <StepProgressRail steps={steps} currentStepIndex={currentStep - 1} />

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-[#fff1f2] border border-[#fecdd3] text-[#be123c] text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Bước 1: Chọn nguồn dữ liệu */}
      {currentStep === 1 && (
        <GlassSurfaceCard variant="glass" padding="lg" className="space-y-5">
          <div className="inline-flex rounded-[12px] border border-slate-200 bg-white/75 p-1">
            <button
              type="button"
              onClick={() => setInputMode("upload")}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-[9px] text-xs font-semibold transition-colors ${
                inputMode === "upload"
                  ? "bg-[#0284C7] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>Tải tệp (PDF, Word, văn bản)</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode("text")}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-[9px] text-xs font-semibold transition-colors ${
                inputMode === "text"
                  ? "bg-[#0284C7] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Dán văn bản trực tiếp</span>
            </button>
          </div>

          {inputMode === "upload" ? (
            <div className="border-2 border-dashed border-sky-200 rounded-2xl p-8 text-center bg-white/60">
              <UploadCloud className="w-11 h-11 text-[#0284C7] mx-auto mb-3" />
              <p className="text-sm font-bold text-[#0F172A]">
                Chọn hoặc kéo thả tệp đề thi mẫu vào đây
              </p>
              <p className="text-xs text-[#64748B] mt-1 mb-4">
                Hỗ trợ định dạng Word (.docx), PDF (.pdf), văn bản (.txt) tối đa 25MB
              </p>
              <input
                type="file"
                accept=".docx,.pdf,.txt"
                id="file-upload"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) setSelectedFile(e.target.files[0]);
                }}
              />
              <label
                htmlFor="file-upload"
                className="inline-flex items-center px-4 py-2 rounded-[10px] bg-white border border-slate-200 text-xs font-semibold text-[#0F172A] cursor-pointer hover:bg-sky-50"
              >
                {selectedFile ? selectedFile.name : "Chọn tệp từ máy tính"}
              </label>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Nội dung câu hỏi cần AI bóc tách:
              </label>
              <textarea
                rows={10}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`Câu 1: Thủ đô của Việt Nam là gì?\nA. Hà Nội\nB. TP. Hồ Chí Minh\nC. Đà Nẵng\nD. Huế\nĐáp án: A\n\nCâu 2: ...`}
                className="w-full rounded-[12px] border border-slate-200 p-3 text-sm font-mono text-[#0F172A] bg-white/85 focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          )}

          <div className="flex justify-between items-center pt-2">
            <Button variant="secondary" size="sm" onClick={onCancel}>
              Hủy bỏ
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleExtract}
              disabled={isProcessing}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              {isProcessing ? "Đang bóc tách câu hỏi…" : "Bắt đầu tạo câu hỏi"}
            </Button>
          </div>
        </GlassSurfaceCard>
      )}

      {/* Bước 2: Kiểm duyệt & chỉnh sửa câu hỏi */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <StagingQuestionEditor
            questions={extractedQuestions}
            onChange={setExtractedQuestions}
          />
          <div className="flex justify-between items-center pt-2">
            <Button variant="secondary" size="sm" onClick={() => setCurrentStep(1)} leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Quay lại nguồn
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCurrentStep(3)}
              disabled={extractedQuestions.length === 0}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Tiếp tục chọn thư mục lưu
            </Button>
          </div>
        </div>
      )}

      {/* Bước 3: Chọn ngân hàng & thư mục đích */}
      {currentStep === 3 && (
        <GlassSurfaceCard variant="glass" padding="lg" className="space-y-5">
          <h3 className="text-base font-bold text-[#0F172A]">
            Xác nhận vị trí lưu cho {extractedQuestions.length} câu hỏi
          </h3>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Ngân hàng câu hỏi <span className="text-rose-600">*</span>
              </label>
              <select
                value={targetBankId}
                onChange={(e) => setTargetBankId(e.target.value)}
                className="w-full rounded-[12px] border border-slate-200 px-3 py-2 text-sm text-[#0F172A] bg-white/90"
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.category_name} ({b.question_count} câu hiện có)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Thư mục đích (tùy chọn)
              </label>
              <select
                value={targetFolderId}
                onChange={(e) => setTargetFolderId(e.target.value)}
                className="w-full rounded-[12px] border border-slate-200 px-3 py-2 text-sm text-[#0F172A] bg-white/90"
              >
                <option value="">(Không đưa vào thư mục cụ thể)</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.folder_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-between items-center pt-2">
            <Button variant="secondary" size="sm" onClick={() => setCurrentStep(2)} leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Quay lại chỉnh sửa
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleBatchSave}
              disabled={isProcessing}
              leftIcon={<Save className="w-4 h-4" />}
            >
              {isProcessing ? "Đang lưu…" : `Lưu ${extractedQuestions.length} câu hỏi`}
            </Button>
          </div>
        </GlassSurfaceCard>
      )}
    </div>
  );
};
