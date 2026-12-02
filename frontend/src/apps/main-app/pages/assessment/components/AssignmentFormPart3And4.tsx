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

import React from "react";
import { clsx } from "clsx";
import { AlertCircle, CalendarClock } from "lucide-react";
import { FormField, mmInputClass } from "../../../components/FormField";
import { LATE_PENALTY_PRESETS, toLocalDatetimeInput } from "../hooks/assignmentFormUtils";
import type { AssignmentFormState } from "../hooks/useAssignmentForm";

export const AssignmentFormPart3And4: React.FC<{ form: AssignmentFormState }> = ({ form }) => {
  const {
    availableFrom, setAvailableFrom, dueDate, setDueDate, untilDate, setUntilDate,
    latePenaltyPercent, setLatePenaltyPercent,
    dueDateError, setDueDateError, scheduleValidation,
    submissionScheduleMode, isVivaRequired, setIsVivaRequired,
    vivaQuestionCount, setVivaQuestionCount, vivaDifficulty, setVivaDifficulty,
  } = form;
  return (
    <>
        {/* Phần 3: Lịch nộp bài & Phạt nộp trễ */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-mm-divider pb-2">
            <CalendarClock className="h-4 w-4 text-mm-blue-hover" />
            <h3 className="font-mm-display text-base font-semibold text-mm-heading">
              Lịch mở đề, Hạn nộp (Due Date) &amp; Hạn khóa cổng (Until Date)
            </h3>
          </div>

          {scheduleValidation.hasError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-4 py-3 text-mm-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1 font-mm-ui text-xs">
                {scheduleValidation.availableError && (
                  <p>{scheduleValidation.availableError}</p>
                )}
                {scheduleValidation.untilError && (
                  <p>{scheduleValidation.untilError}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              label="Thời điểm mở nhận bài"
              htmlFor="assignment-available-from"
              error={scheduleValidation.availableError}
              helper="Để trống để mở ngay khi xuất bản"
            >
              <input
                id="assignment-available-from"
                type="datetime-local"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
                className={mmInputClass(Boolean(scheduleValidation.availableError))}
              />
            </FormField>

            <FormField
              label="Hạn nộp chính thức (Due Date)"
              htmlFor="assignment-due-date"
              required
              error={dueDateError}
              helper="Nộp sau mốc này bị tính nộp trễ"
            >
              <input
                id="assignment-due-date"
                type="datetime-local"
                value={dueDate}
                onChange={(e) => {
                  const oldAuto = dueDate && untilDate && Math.abs(new Date(untilDate).getTime() - (new Date(dueDate).getTime() + 5 * 86400000)) < 60000;
                  setDueDate(e.target.value);
                  if (!untilDate || oldAuto) {
                    const nextUntil = new Date(new Date(e.target.value).getTime() + 5 * 86400000);
                    setUntilDate(toLocalDatetimeInput(nextUntil.toISOString()));
                  }
                  if (dueDateError) setDueDateError(null);
                }}
                className={mmInputClass(
                  Boolean(dueDateError || scheduleValidation.availableError)
                )}
              />
            </FormField>

            <FormField
              label="Hạn đóng cổng (Until Date)"
              htmlFor="assignment-until-date"
              error={scheduleValidation.untilError}
              helper="Tự đề xuất sau Due Date 5 ngày; có thể chỉnh riêng. Nộp muộn được nhận tới thời điểm này."
            >
              <input
                id="assignment-until-date"
                type="datetime-local"
                value={untilDate}
                onChange={(e) => setUntilDate(e.target.value)}
                className={mmInputClass(Boolean(scheduleValidation.untilError))}
              />
            </FormField>
          </div>

          <FormField
            label="Tỷ lệ trừ điểm khi nộp trễ (% / ngày)"
            htmlFor="assignment-late-penalty"
            helper="Chọn nhanh mức phổ biến hoặc nhập tỷ lệ tùy chỉnh từ 0% đến 100%"
          >
            <div className="flex flex-wrap items-center gap-2">
              {LATE_PENALTY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLatePenaltyPercent(preset)}
                  className={clsx(
                    "rounded-mm-btn border px-3.5 py-2 font-mm-data text-xs font-semibold transition-colors",
                    latePenaltyPercent === preset
                      ? "border-mm-blue-hover bg-mm-blue-light/35 text-mm-blue-deep"
                      : "border-mm-border bg-mm-bg text-mm-text-secondary hover:bg-mm-divider/50"
                  )}
                >
                  {preset}%
                </button>
              ))}
              <div className="w-28">
                <input
                  id="assignment-late-penalty"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={latePenaltyPercent}
                  onChange={(e) => setLatePenaltyPercent(Number(e.target.value))}
                  className={mmInputClass(false)}
                />
              </div>
            </div>
          </FormField>
        </section>

        {submissionScheduleMode === "SINGLE" && (
          <section className="space-y-4 rounded-xl border border-[#7FBBDD]/60 bg-[#F5FBFD] p-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#0f2236]">
              <input
                id="assignment-viva-required"
                type="checkbox"
                checked={isVivaRequired}
                onChange={(e) => setIsVivaRequired(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-mm-blue-hover"
              />
              <span>Kích hoạt phỏng vấn vấn đáp Viva Sandbox sau khi nộp bài</span>
            </label>

            {isVivaRequired && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Số câu hỏi Viva" htmlFor="assignment-viva-count">
                  <input
                    id="assignment-viva-count"
                    type="number"
                    min={1}
                    max={10}
                    value={vivaQuestionCount}
                    onChange={(e) => setVivaQuestionCount(Number(e.target.value))}
                    className={mmInputClass(false)}
                  />
                </FormField>
                <FormField label="Độ khó câu hỏi Viva" htmlFor="assignment-viva-difficulty">
                  <select
                    id="assignment-viva-difficulty"
                    value={vivaDifficulty}
                    onChange={(e) => setVivaDifficulty(e.target.value as "EASY" | "MEDIUM" | "HARD")}
                    className={mmInputClass(false)}
                  >
                    <option value="EASY">Cơ bản (EASY)</option>
                    <option value="MEDIUM">Trung bình (MEDIUM)</option>
                    <option value="HARD">Nâng cao (HARD)</option>
                  </select>
                </FormField>
              </div>
            )}
          </section>
        )}
    </>
  );
};
