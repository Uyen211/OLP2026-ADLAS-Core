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

import React, { useMemo, useState } from "react";
import { FileUp, Pencil, Save, X } from "lucide-react";
import { RichTextEditor } from "../../../../../components/editors/RichTextEditor";
import { parseSyllabusFromHtml, serializeSyllabusToHtml } from "../../../../../core/utils/syllabusParser";
import { createEmptySyllabus, type UniversitySyllabus } from "../../../../../core/utils/syllabusTypes";
import { FormField, mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { StructuredSyllabusEditor } from "./StructuredSyllabusEditor";
import { StructuredSyllabusView } from "./StructuredSyllabusView";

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
  const [editing, setEditing] = useState(false);
  const parsedSyllabus = useMemo(() => parseSyllabusFromHtml(syllabusHtml), [syllabusHtml]);

  const handleStructuredChange = (next: UniversitySyllabus) => {
    if (next.courseNameVi.trim() && next.courseNameVi !== name) onNameChange(next.courseNameVi);
    if (next.totalCredits > 0 && next.totalCredits !== credits) onCreditsChange(next.totalCredits);
    onSyllabusChange(serializeSyllabusToHtml(next));
  };

  const handleUpgradeToStructured = () => {
    const empty = createEmptySyllabus(name, courseCode, credits);
    empty.description = syllabusHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    onSyllabusChange(serializeSyllabusToHtml(empty));
    setEditing(true);
  };

  return (
    <MmCard variant="standard" radius="card" padding="lg">
      <div className="mb-5 flex flex-col justify-between gap-3 border-b border-mm-divider pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-mm-mid text-[22px] font-medium text-mm-heading">
            Đề cương chi tiết học phần
          </h2>
          <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
            Thông tin học phần, phân bổ thời gian, tài liệu học tập và cơ cấu đánh giá
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <MmButton type="button" variant="secondary" onClick={onOpenImportTemplate}>
              <FileUp className="h-4 w-4" />
              <span>Nhập đề cương</span>
            </MmButton>
            <MmButton type="button" variant={editing ? "secondary" : "brand"} onClick={() => setEditing((v) => !v)}>
              {editing ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
              <span>{editing ? "Đóng chỉnh sửa" : "Chỉnh sửa"}</span>
            </MmButton>
          </div>
        )}
      </div>

      {!editing ? (
        parsedSyllabus ? (
          <StructuredSyllabusView syllabus={parsedSyllabus} />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>Mã học phần: <strong className="text-[#0F172A]">{courseCode}</strong> · Số tín chỉ: <strong className="text-[#0F172A]">{credits}</strong></span>
              {canEdit && (
                <button type="button" onClick={handleUpgradeToStructured} className="font-semibold text-[#0284C7] hover:underline">
                  Chuyển sang mẫu 16 mục chuẩn
                </button>
              )}
            </div>
            <RichTextEditor value={syllabusHtml} onChange={onSyllabusChange} readOnly editorClassName="min-h-[240px]" />
          </div>
        )
      ) : (
        <form onSubmit={(e) => { onSubmit(e); setEditing(false); }} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <FormField label="Tên môn học" htmlFor="syllabus-name" required>
                <input id="syllabus-name" type="text" value={name} onChange={(e) => onNameChange(e.target.value)} className={mmInputClass(false)} />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Mã học phần" htmlFor="syllabus-course-code" required>
                <input id="syllabus-course-code" type="text" disabled value={courseCode} className={`${mmInputClass(false)} bg-mm-divider/60 font-mm-mono text-mm-text-secondary`} />
              </FormField>
            </div>
            <div className="sm:col-span-1">
              <FormField label="Số tín chỉ" htmlFor="syllabus-credits" required>
                <input id="syllabus-credits" type="number" min={1} max={10} value={credits} onChange={(e) => onCreditsChange(Number(e.target.value))} className={mmInputClass(false)} />
              </FormField>
            </div>
          </div>

          {parsedSyllabus ? (
            <StructuredSyllabusEditor
              syllabus={parsedSyllabus}
              syllabusHtml={syllabusHtml}
              onChangeStructured={handleStructuredChange}
              onChangeRawHtml={onSyllabusChange}
            />
          ) : (
            <RichTextEditor
              value={syllabusHtml}
              onChange={onSyllabusChange}
              editorClassName="min-h-[400px] max-h-[600px] overflow-y-auto scroll-contain"
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <MmButton type="button" variant="secondary" onClick={() => setEditing(false)}>Hủy</MmButton>
            <MmButton type="submit" variant="brand" loading={savingSyllabus}>
              <Save className="h-4 w-4" />
              <span>Lưu đề cương</span>
            </MmButton>
          </div>
        </form>
      )}
    </MmCard>
  );
};
