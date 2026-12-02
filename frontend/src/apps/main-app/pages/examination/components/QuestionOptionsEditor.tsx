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
import { Plus, Trash2 } from "lucide-react";
import type { QuestionType } from "../../../../../types/examination";
import { mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";

export interface OptionDraft {
  key: string;
  text: string;
  is_correct: boolean;
}

export const QuestionOptionsEditor: React.FC<{
  questionType: QuestionType;
  options: OptionDraft[];
  onToggleCorrect: (index: number) => void;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
  onChangeText: (index: number, value: string) => void;
}> = ({ questionType, options, onToggleCorrect, onAddOption, onRemoveOption, onChangeText }) => {
  if (questionType === "ESSAY") return null;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-mm-ui text-sm font-medium text-mm-heading">
          Các phương án trả lời{" "}
          <span className="font-normal text-mm-text-muted">
            ({questionType === "MULTIPLE_CHOICE" ? "chọn đúng 1 đáp án đúng" : "chọn 1 hoặc nhiều đáp án đúng"})
          </span>
        </span>
        {options.length < 10 && (
          <MmButton variant="secondary" size="sm" onClick={onAddOption}>
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm phương án</span>
          </MmButton>
        )}
      </div>

      <div className="space-y-2">
        {options.map((opt, idx) => (
          <div key={`${opt.key}-${idx}`} className="flex items-center gap-2.5 rounded-mm-panel border border-mm-border bg-mm-bg p-2.5">
            <input
              type={questionType === "MULTIPLE_CHOICE" ? "radio" : "checkbox"}
              name="correct-option"
              checked={opt.is_correct}
              onChange={() => onToggleCorrect(idx)}
              aria-label={`Đánh dấu phương án ${opt.key} là đáp án đúng`}
              className="h-4 w-4 cursor-pointer accent-mm-blue-hover"
            />
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mm-divider font-mm-mono text-xs font-medium text-mm-heading">
              {opt.key}
            </span>
            <input
              type="text"
              value={opt.text}
              onChange={(e) => onChangeText(idx, e.target.value)}
              placeholder={`Nhập nội dung phương án ${opt.key} (hỗ trợ $...$ và \`code\`)`}
              className={mmInputClass(false)}
            />
            {options.length > 2 && (
              <button
                type="button"
                title="Xóa phương án"
                onClick={() => onRemoveOption(idx)}
                className="rounded-mm-tag p-1.5 text-mm-text-muted hover:bg-mm-danger-bg hover:text-mm-danger"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
