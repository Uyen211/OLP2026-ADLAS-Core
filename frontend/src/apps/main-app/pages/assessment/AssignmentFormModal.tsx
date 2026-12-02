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
import { clsx } from "clsx";
import { AlertCircle, FileUp, Paperclip, Send, Trash2 } from "lucide-react";
import { RichTextEditor } from "../../../../components/editors/RichTextEditor";
import type { AssignmentAuthoringResponse, AssignmentDetail } from "../../../../types/assessment";
import { FormField, mmInputClass } from "../../components/FormField";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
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
    instructionsError, setInstructionsError, bannerError, scheduleValidation,
    isBusy, isAlreadyPublished, handleAttachmentUpload, handleSave,
  } = form;

  return (
    <MmModal
      open={open}
      title={editingAssignment ? "Chỉnh sửa cấu hình bài tập" : "Tạo bài tập mới"}
      subtitle="Thiết lập đề bài, lịch hạn nộp (Due Date / Until Date) và phân loại nhóm điểm"
      maxWidthClass="max-w-3xl"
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
            onClick={() => void handleSave(true)}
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

          <FormField
            label="Nội dung đề bài & Hướng dẫn thực hiện"
            required
            error={instructionsError}
          >
            <RichTextEditor
              value={instructions}
              onChange={(html) => {
                setInstructions(html);
                if (instructionsError) setInstructionsError(null);
              }}
            />
          </FormField>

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
    </MmModal>
  );
};
