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

import React, { useEffect, useState } from "react";
import { Download, FileText, Upload } from "lucide-react";
import { extractTextFromSyllabusFile } from "../../../../../core/utils/docxTextExtractor";
import { parseSyllabusText, serializeSyllabusToHtml } from "../../../../../core/utils/syllabusParser";
import {
  SAMPLE_CSE280_SYLLABUS_TEXT,
  createEmptySyllabus,
  type UniversitySyllabus,
} from "../../../../../core/utils/syllabusTypes";
import { courseService } from "../../../../../services/courseService";
import { ApiError } from "../../../../../services/httpClient";
import { learningService } from "../../../../../services/learningService";
import type { CourseDetail, CourseSummary } from "../../../../../types/course";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";
import { showToast } from "../../../components/Toast";
import { ImportSyllabusPreview } from "./ImportSyllabusPreview";

interface ImportSyllabusModalProps {
  open: boolean;
  course: CourseDetail;
  onClose: () => void;
  onImported: () => void;
}

export const ImportSyllabusModal: React.FC<ImportSyllabusModalProps> = ({
  open,
  course,
  onClose,
  onImported,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [tab, setTab] = useState<"paste" | "template" | "blank">("paste");
  const [rawText, setRawText] = useState("");
  const [preview, setPreview] = useState<UniversitySyllabus | null>(null);
  const [templates, setTemplates] = useState<CourseSummary[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [autoCreateModules, setAutoCreateModules] = useState(true);
  const [autoCreateLos, setAutoCreateLos] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setPreview(null);
    courseService.listTemplates().then((list) => {
      setTemplates(list);
      if (list[0]) setSelectedTemplateId(list[0].id);
    }).catch(() => setTemplates([]));
  }, [open]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setRawText(await extractTextFromSyllabusFile(file));
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Không đọc được tệp.");
    }
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSE280_SYLLABUS_TEXT], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Mau_De_Cuong_CSE280_16_Muc.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleNext = () => {
    if (tab === "blank") {
      setPreview(createEmptySyllabus(course.name, course.course_code, course.credits));
      setStep(2);
      return;
    }
    if (!rawText.trim()) {
      showToast("warning", "Vui lòng dán nội dung đề cương hoặc chọn tệp.");
      return;
    }
    setPreview(parseSyllabusText(rawText));
    setStep(2);
  };

  const handleConfirm = async () => {
    setBusy(true);
    try {
      if (tab === "template" && selectedTemplateId) {
        await courseService.importSyllabusTemplate(course.id, selectedTemplateId);
        showToast("success", "Đã nhập đề cương từ môn mẫu hệ thống.");
        onImported();
        onClose();
        return;
      }
      if (!preview) return;
      await courseService.updateSyllabus(course.id, {
        name: preview.courseNameVi.trim() || course.name,
        credits: preview.totalCredits || course.credits,
        syllabus_text: serializeSyllabusToHtml(preview),
      });
      if (autoCreateModules && preview.scheduleRows.length > 0) {
        for (let i = 0; i < preview.scheduleRows.length; i++) {
          const r = preview.scheduleRows[i];
          await learningService.createModule(course.id, {
            title: `${r.chapter}${r.content ? `: ${r.content}` : ""}`,
            order_index: i + 1,
          }).catch(() => undefined);
        }
      }
      if (autoCreateLos && preview.parsedLos.length > 0) {
        for (const lo of preview.parsedLos) {
          await courseService.createLearningObjective(course.id, {
            code: lo.code,
            description: lo.description,
            bloom_level: "UNDERSTAND",
          }).catch(() => undefined);
        }
      }
      showToast("success", "Đã nhập đề cương chi tiết thành công!");
      onImported();
      onClose();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể nhập đề cương.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <MmModal
      open={open}
      onClose={onClose}
      title={step === 1 ? "Nhập đề cương chi tiết (Bước 1/2)" : "Xem trước & Kiểm tra (Bước 2/2)"}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {step === 2 && (
            <MmButton type="button" variant="secondary" onClick={() => setStep(1)} disabled={busy}>Quay lại</MmButton>
          )}
          <MmButton type="button" variant="secondary" onClick={onClose} disabled={busy}>Đóng</MmButton>
          {step === 1 && tab !== "template" ? (
            <MmButton type="button" variant="brand" onClick={handleNext}>Tiếp tục kiểm tra</MmButton>
          ) : (
            <MmButton type="button" variant="brand" loading={busy} onClick={() => void handleConfirm()}>
              Xác nhận nhập đề cương
            </MmButton>
          )}
        </>
      }
    >
      {step === 1 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-mm-divider pb-3">
            {[
              { id: "paste", label: "Dán văn bản / Tải tệp" },
              { id: "template", label: "Môn mẫu hệ thống" },
              { id: "blank", label: "Khung mẫu chuẩn trống" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as "paste" | "template" | "blank")}
                className={`rounded-[10px] px-3 py-1.5 text-xs font-semibold ${
                  tab === item.id ? "bg-[#0284C7] text-white" : "bg-slate-100 text-[#475569]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "paste" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Chọn tệp (.docx, .md, .txt)</span>
                  <input type="file" accept=".docx,.md,.txt" onChange={(e) => void handleFile(e)} className="hidden" />
                </label>
                <button type="button" onClick={downloadSample} className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline">
                  <Download className="h-3.5 w-3.5" /> Tải file mẫu chuẩn 16 mục
                </button>
              </div>
              <textarea
                rows={10}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Dán nội dung đề cương 16 mục (tự động sửa lỗi font TCVN3/VNI cũ)..."
                className="w-full rounded-[12px] border border-slate-200 p-3 text-xs font-mono focus:border-[#0284C7] focus:outline-none"
              />
            </div>
          )}

          {tab === "template" && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#0F172A]">Chọn môn mẫu</label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full rounded-[12px] border border-slate-200 p-2.5 text-sm"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.course_code} — {t.name} ({t.credits} tín chỉ)</option>
                ))}
              </select>
            </div>
          )}

          {tab === "blank" && (
            <div className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 text-sm text-[#475569] flex items-start gap-2.5">
              <FileText className="h-4 w-4 mt-0.5 text-[#0284C7] shrink-0" />
              <span>Chèn khung đề cương 16 mục chuẩn đại học Việt Nam với thông tin cơ bản từ môn học hiện tại để giảng viên điền chi tiết.</span>
            </div>
          )}
        </div>
      ) : preview ? (
        <ImportSyllabusPreview
          syllabus={preview}
          autoCreateModules={autoCreateModules}
          autoCreateLos={autoCreateLos}
          onToggleModules={setAutoCreateModules}
          onToggleLos={setAutoCreateLos}
        />
      ) : null}
    </MmModal>
  );
};
