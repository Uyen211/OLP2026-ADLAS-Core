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

import type { LOResponse } from "../../../../../types/course";
import type { SocraticBloomLevel, SocraticCriterion } from "../../../../../types/learning";
import { MmButton } from "../../../components/MmButton";

export interface ExerciseDraft {
  id?: string;
  questionText: string;
  loId: string;
  bloomLevel: SocraticBloomLevel;
  isRequired: boolean;
  criteria: SocraticCriterion[];
}

export function emptyCriterion(id: string): SocraticCriterion {
  return { id, label: "", description: "", hint: "" };
}

const bloomOptions: { value: SocraticBloomLevel; label: string }[] = [
  { value: "UNDERSTAND", label: "Hiểu bản chất (Understand)" },
  { value: "APPLY", label: "Vận dụng (Apply)" },
  { value: "ANALYZE", label: "Phân tích (Analyze)" },
  { value: "EVALUATE", label: "Đánh giá (Evaluate)" },
  { value: "CREATE", label: "Sáng tạo (Create)" },
];

const fieldClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900";

interface SocraticExerciseFormProps {
  draft: ExerciseDraft;
  availableLos: LOResponse[];
  busy: boolean;
  onChange: (next: ExerciseDraft) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function SocraticExerciseForm({
  draft,
  availableLos,
  busy,
  onChange,
  onSave,
  onCancel,
}: SocraticExerciseFormProps) {
  function setCriterion(index: number, field: "label" | "description" | "hint", value: string) {
    onChange({
      ...draft,
      criteria: draft.criteria.map((c, i) => (i === index ? { ...c, [field]: value } : c)),
    });
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <label className="block font-medium">
        Tình huống và câu hỏi
        <textarea
          required
          maxLength={2000}
          rows={4}
          value={draft.questionText}
          className={fieldClass}
          onChange={(event) => onChange({ ...draft, questionText: event.target.value })}
        />
      </label>
      <label className="block font-medium">
        Chuẩn đầu ra
        <select
          required
          value={draft.loId}
          className={fieldClass}
          onChange={(event) => onChange({ ...draft, loId: event.target.value })}
        >
          <option value="">Chọn chuẩn đầu ra</option>
          {availableLos.map((lo) => (
            <option key={lo.id} value={lo.id}>
              {lo.code} · {lo.description}
            </option>
          ))}
        </select>
      </label>
      <label className="block font-medium">
        Mức độ nhận thức Bloom
        <select
          value={draft.bloomLevel}
          className={fieldClass}
          onChange={(event) =>
            onChange({ ...draft, bloomLevel: event.target.value as SocraticBloomLevel })
          }
        >
          {bloomOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 font-medium text-slate-800">
        <input
          type="checkbox"
          checked={draft.isRequired}
          onChange={(event) => onChange({ ...draft, isRequired: event.target.checked })}
          className="h-4 w-4 rounded border-slate-300"
        />
        <span>Bắt buộc sinh viên hoàn thành đối thoại Socratic trước khi sang nội dung tiếp theo</span>
      </label>
      <p className="text-xs text-slate-500">
        Lưu ý: Hiện tại mỗi mục/bài hỗ trợ 1 câu hỏi Socratic active (tối đa 3 lượt đối thoại).
      </p>
      <p className="text-slate-600">Nhập 2–3 tiêu chí và duyệt lời gợi mở cho từng tiêu chí trước khi lưu.</p>
      {draft.criteria.map((criterion, index) => (
        <fieldset key={criterion.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 font-semibold">Tiêu chí {index + 1}</legend>
          <label className="block font-medium">
            Tên tiêu chí
            <input
              required
              maxLength={100}
              value={criterion.label}
              className={fieldClass}
              onChange={(event) => setCriterion(index, "label", event.target.value)}
            />
          </label>
          <label className="block font-medium">
            Dấu hiệu trong câu trả lời
            <textarea
              required
              maxLength={500}
              rows={2}
              value={criterion.description}
              className={fieldClass}
              onChange={(event) => setCriterion(index, "description", event.target.value)}
            />
          </label>
          <label className="block font-medium">
            Lời gợi mở
            <textarea
              required
              maxLength={500}
              rows={2}
              value={criterion.hint}
              className={fieldClass}
              onChange={(event) => setCriterion(index, "hint", event.target.value)}
            />
          </label>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        {draft.criteria.length === 2 ? (
          <MmButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => onChange({ ...draft, criteria: [...draft.criteria, emptyCriterion("c3")] })}
          >
            Thêm tiêu chí thứ ba
          </MmButton>
        ) : (
          <MmButton
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => onChange({ ...draft, criteria: draft.criteria.slice(0, 2) })}
          >
            Bỏ tiêu chí thứ ba
          </MmButton>
        )}
        <MmButton
          type="submit"
          size="sm"
          disabled={
            busy ||
            !draft.questionText.trim() ||
            !draft.loId ||
            draft.criteria.some((c) => !c.label.trim() || !c.description.trim() || !c.hint.trim())
          }
        >
          Lưu câu hỏi
        </MmButton>
        <MmButton type="button" size="sm" variant="secondary" disabled={busy} onClick={onCancel}>
          Hủy
        </MmButton>
      </div>
    </form>
  );
}
