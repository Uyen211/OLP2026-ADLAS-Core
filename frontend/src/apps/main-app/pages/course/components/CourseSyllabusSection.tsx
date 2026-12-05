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

import React from "react";
import { Copy, Save } from "lucide-react";
import { FormField, mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { RichTextEditor } from "../../../../../components/editors/RichTextEditor";

interface CourseSyllabusSectionProps {
  courseCode: string;
  name: string;
  credits: number;
  syllabusHtml: string;
  canEdit: boolean;
  savingSyllabus: boolean;
  onNameChange: (v: string) => void;
  onCreditsChange: (v: number) => void;
  onSyllabusChange: (v: string) => void;
  onOpenImportTemplate: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CourseSyllabusSection: React.FC<CourseSyllabusSectionProps> = ({
  courseCode,
  name,
  credits,
  syllabusHtml,
  canEdit,
  savingSyllabus,
  onNameChange,
  onCreditsChange,
  onSyllabusChange,
  onOpenImportTemplate,
  onSubmit,
}) => {
  return (
    <MmCard variant="standard" radius="card" padding="lg">
      <div className="mb-6 flex flex-col justify-between gap-3 border-b border-mm-divider pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-mm-mid text-[24px] font-medium text-mm-heading">
            Đề cương chi tiết môn học
          </h2>
          <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
            Thông tin học phần, số tín chỉ và nội dung đề cương giảng dạy
          </p>
        </div>

        {canEdit && (
          <MmButton variant="secondary" onClick={onOpenImportTemplate}>
            <Copy className="h-4 w-4" />
            <span>Nạp từ Môn mẫu</span>
          </MmButton>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <div className="sm:col-span-3">
            <FormField label="Tên môn học" htmlFor="syllabus-name" required>
              <input
                id="syllabus-name"
                type="text"
                disabled={!canEdit}
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                className={mmInputClass(false)}
              />
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <FormField label="Mã học phần" htmlFor="syllabus-course-code" required>
              <input
                id="syllabus-course-code"
                type="text"
                disabled
                value={courseCode}
                className={`${mmInputClass(false)} bg-mm-divider/60 font-mm-mono text-mm-text-secondary`}
              />
            </FormField>
          </div>

          <div className="sm:col-span-1">
            <FormField label="Số tín chỉ" htmlFor="syllabus-credits" required>
              <input
                id="syllabus-credits"
                type="number"
                min={1}
                max={6}
                disabled={!canEdit}
                value={credits}
                onChange={(e) => onCreditsChange(Number(e.target.value))}
                className={mmInputClass(false)}
              />
            </FormField>
          </div>
        </div>

        <FormField label="Nội dung đề cương và mục tiêu môn học">
          <RichTextEditor
            value={syllabusHtml}
            onChange={onSyllabusChange}
            readOnly={!canEdit}
            editorClassName="min-h-[320px] max-h-[420px] overflow-y-auto scroll-contain"
          />
        </FormField>

        {canEdit && (
          <div className="flex justify-end pt-2">
            <MmButton type="submit" variant="brand" loading={savingSyllabus}>
              <Save className="h-4 w-4" />
              <span>Lưu đề cương</span>
            </MmButton>
          </div>
        )}
      </form>
    </MmCard>
  );
};
