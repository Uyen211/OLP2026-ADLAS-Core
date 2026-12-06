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

import React, { useEffect, useRef } from "react";
import { clsx } from "clsx";
import { AlertCircle, FileUp, Paperclip, Send, Trash2 } from "lucide-react";
import { RichTextEditor } from "../../../../components/editors/RichTextEditor";
import type { AssignmentAuthoringResponse, AssignmentDetail } from "../../../../types/assessment";
import { FormField, mmInputClass } from "../../components/FormField";
import { MmButton } from "../../components/MmButton";
import { showToast } from "../../components/Toast";
import { SlideOverDrawer } from "../../../../components/ui/Drawer";
import { AssignmentFormPart2 } from "./components/AssignmentFormPart2";
import { AssignmentFormPart3And4 } from "./components/AssignmentFormPart3And4";
import { useAssignmentForm } from "./hooks/useAssignmentForm";

export interface AssignmentFormModalProps {
  open: boolean;
  courseId: string;
  editingAssignment?: AssignmentDetail | AssignmentAuthoringResponse | null;
  onClose: () => void;
  onSaved: (saved: AssignmentAuthoringResponse) => void;
}

export const AssignmentFormModal: React.FC<AssignmentFormModalProps> = ({
  open, courseId, editingAssignment, onClose, onSaved,
}) => {
  const form = useAssignmentForm(open, courseId, editingAssignment, onSaved, onClose);
  const {
    title, setTitle, instructions, setInstructions, attachmentUrl, setAttachmentUrl,
    uploadingAttachment, savingMode, titleError, setTitleError,
    instructionsError, setInstructionsError, dueDateError, maxAttemptsError,
    bannerError, scheduleValidation,
    isBusy, isAlreadyPublished, handleAttachmentUpload, handleSave,
  } = form;

  const titleWrapRef = useRef<HTMLDivElement | null>(null);
  const instructionsWrapRef = useRef<HTMLDivElement | null>(null);
  const bannerWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (titleError) titleWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    else if (instructionsError) instructionsWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    else if (bannerError) bannerWrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [titleError, instructionsError, bannerError]);

  const handlePublishClick = () => {
    void handleSave(true);
    window.setTimeout(() => {
      if (titleWrapRef.current?.querySelector("[role='alert'], .text-mm-danger")) {
        titleWrapRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("warning", "Vui lòng kiểm tra lại: Tiêu đề bài tập.");
      } else if (instructionsWrapRef.current?.querySelector("[role='alert'], .text-mm-danger")) {
        instructionsWrapRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("warning", "Vui lòng bổ sung Nội dung đề bài & Hướng dẫn thực hiện.");
      } else if (dueDateError || maxAttemptsError) {
        showToast("warning", "Vui lòng kiểm tra lại thông tin lịch nộp hoặc số lần nộp.");
      }
    }, 30);
  };

  return (
    <SlideOverDrawer
      isOpen={open}
      title={editingAssignment ? "Chỉnh sửa cấu hình bài tập" : "Tạo bài tập mới"}
      subtitle="Thiết lập đề bài, lịch hạn nộp (Due Date / Until Date) và phân loại nhóm điểm"
      width="xl"
      onClose={onClose}
      footer={
        <>
          <MmButton variant="secondary" onClick={onClose} disabled={isBusy}>
            Hủy bỏ
          </MmButton>

          <MmButton
            variant="brand"
            loading={savingMode === "publish"}
            disabled={isBusy || scheduleValidation.hasError}
            onClick={handlePublishClick}
          >
            <Send className="h-4 w-4" />
            <span>{isAlreadyPublished ? "Lưu thay đổi" : "Lưu & Xuất bản"}</span>
          </MmButton>
        </>
      }
    >
      <div className="space-y-6">
        {bannerError && (
          <div
            ref={bannerWrapRef}
            role="alert"
            className="flex items-start gap-2.5 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-4 py-3 text-mm-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-mm-ui text-sm">{bannerError}</span>
          </div>
        )}

        <section className="space-y-4">
          <div className="border-b border-mm-divider pb-2">
            <h3 className="font-mm-display text-base font-semibold text-mm-heading">
              Thông tin chung &amp; Đề bài
            </h3>
          </div>

          <div ref={titleWrapRef}>
            <FormField
              label="Tiêu đề bài tập"
              htmlFor="assignment-title"
              required
              error={titleError}
              helper={`Độ dài yêu cầu: 5 - 150 ký tự (hiện tại ${title.trim().length}/150)`}
            >
              <input
                id="assignment-title"
                type="text"
                maxLength={150}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError) setTitleError(null);
                }}
                placeholder="Ví dụ: Bài tập giữa kỳ — Xây dựng dịch vụ quản lý thư viện"
                className={mmInputClass(Boolean(titleError))}
              />
            </FormField>
          </div>

          <div ref={instructionsWrapRef}>
            <FormField
              label="Nội dung đề bài & Hướng dẫn thực hiện"
              required
              error={instructionsError}
            >
              <RichTextEditor
                value={instructions}
                editorClassName="min-h-[180px] max-h-[300px] overflow-y-auto scroll-contain"
                onChange={(html) => {
                  setInstructions(html);
                  if (instructionsError) setInstructionsError(null);
                }}
              />
            </FormField>
          </div>

          <FormField
            label="Tệp đính kèm đề bài (tùy chọn)"
            htmlFor="assignment-attachment-url"
            helper="Tải tệp đặc tả hoặc mẫu bài làm lên máy chủ hoặc dán đường dẫn tài liệu"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Paperclip className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
                <input
                  id="assignment-attachment-url"
                  type="text"
                  maxLength={500}
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://... hoặc tải tệp từ máy"
                  className={clsx(mmInputClass(false), "pl-9")}
                />
              </div>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-mm-btn bg-mm-btn-secondary px-4 py-2.5 font-mm-ui text-sm font-semibold text-mm-heading transition-colors hover:bg-mm-border">
                <FileUp className="h-4 w-4" />
                <span>{uploadingAttachment ? "Đang tải..." : "Tải tệp lên"}</span>
                <input
                  type="file"
                  className="hidden"
                  disabled={uploadingAttachment}
                  onChange={(e) => void handleAttachmentUpload(e)}
                />
              </label>
              {attachmentUrl && (
                <button
                  type="button"
                  title="Xóa tệp đính kèm"
                  onClick={() => setAttachmentUrl("")}
                  className="inline-flex items-center justify-center rounded-mm-btn border border-mm-border px-3 py-2 text-mm-danger transition-colors hover:bg-mm-danger-bg"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </FormField>
        </section>

        <AssignmentFormPart2 form={form} />
        <AssignmentFormPart3And4 form={form} />
      </div>
    </SlideOverDrawer>
  );
};
