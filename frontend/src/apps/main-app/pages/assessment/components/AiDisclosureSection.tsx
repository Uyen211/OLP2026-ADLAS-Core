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
import { clsx } from "clsx";
import { Bot, CheckCircle2 } from "lucide-react";

const AI_TOOL_OPTIONS = [
  { id: "chatgpt", label: "ChatGPT (OpenAI)" },
  { id: "claude", label: "Claude (Anthropic)" },
  { id: "copilot", label: "GitHub Copilot" },
  { id: "gemini", label: "Google Gemini" },
  { id: "cursor", label: "Cursor AI" },
  { id: "other", label: "Công cụ khác" },
];

interface AiDisclosureSectionProps {
  normalizedPolicy: string;
  selfContributionPct: number;
  toolsUsed: string[];
  usageDescription: string;
  yellowDescriptionTooShort: boolean;
  onChangeSelfPct: (v: number) => void;
  onToggleTool: (id: string) => void;
  onChangeDescription: (v: string) => void;
}

export const AiDisclosureSection: React.FC<AiDisclosureSectionProps> = ({
  normalizedPolicy,
  selfContributionPct,
  toolsUsed,
  usageDescription,
  yellowDescriptionTooShort,
  onChangeSelfPct,
  onToggleTool,
  onChangeDescription,
}) => {
  return (
    <section className="space-y-4 rounded-mm-card border border-mm-border bg-mm-bg p-5">
      <div className="flex items-center gap-2 border-b border-mm-divider pb-2.5">
        <Bot className="h-4 w-4 text-mm-blue-hover" />
        <h3 className="font-mm-display text-sm font-semibold text-mm-heading">
          Khai báo mức độ sử dụng Trí tuệ nhân tạo (AI Disclosure)
        </h3>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mm-ui font-medium text-mm-heading">Mức độ sử dụng AI hỗ trợ:</span>
          <span className="rounded-full bg-mm-blue-light/35 px-3 py-0.5 font-mm-data text-xs font-semibold text-mm-blue-deep">
            {100 - selfContributionPct}% AI hỗ trợ ({selfContributionPct}% Tự làm)
          </span>
        </div>
        <input
          type="range"
          aria-label="Mức độ sử dụng AI hỗ trợ"
          min={0}
          max={100}
          step={5}
          value={100 - selfContributionPct}
          disabled={normalizedPolicy === "RED"}
          onChange={(e) => onChangeSelfPct(100 - Number(e.target.value))}
          className={clsx(
            "h-2 w-full appearance-none rounded-lg bg-mm-divider accent-mm-blue-primary",
            normalizedPolicy === "RED" ? "cursor-not-allowed opacity-60" : "cursor-pointer"
          )}
        />
        {normalizedPolicy === "RED" ? (
          <p className="font-mm-ui text-xs text-mm-danger">
            Chính sách mức Đỏ khóa cố định tỷ lệ sử dụng AI ở 0% (100% Tự làm) và không cho phép khai báo công cụ AI.
          </p>
        ) : (
          <div className="flex justify-between font-mm-data text-[11px] text-mm-text-muted">
            <span>0% (Tự làm 100%)</span>
            <span>50%</span>
            <span>100% AI hỗ trợ</span>
          </div>
        )}
      </div>

      {normalizedPolicy === "RED" ? (
        <div className="space-y-1.5">
          <label htmlFor="pledge-red-statement" className="block font-mm-ui text-xs font-medium text-mm-heading">
            Xác nhận không sử dụng AI (tự động điền hợp lệ):
          </label>
          <textarea
            id="pledge-red-statement"
            rows={2}
            readOnly
            value={usageDescription}
            className="w-full cursor-not-allowed rounded-mm-btn border border-mm-border bg-mm-divider/40 p-3 font-mm-ui text-xs text-mm-text-secondary"
          />
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <span className="block font-mm-ui text-xs font-medium text-mm-heading">
              Các công cụ AI đã sử dụng (để trống nếu không dùng):
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {AI_TOOL_OPTIONS.map((tool) => {
                const checked = toolsUsed.includes(tool.id);
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onToggleTool(tool.id)}
                    className={clsx(
                      "flex items-center gap-2 rounded-mm-btn border px-3 py-2 text-left font-mm-ui text-xs transition-colors",
                      checked
                        ? "border-mm-blue-hover bg-mm-blue-light/30 font-medium text-mm-blue-deep"
                        : "border-mm-border bg-mm-bg text-mm-text-secondary hover:bg-mm-divider/40"
                    )}
                  >
                    <span
                      className={clsx(
                        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        checked ? "border-mm-blue-hover bg-mm-blue-hover text-white" : "border-mm-border bg-mm-bg"
                      )}
                    >
                      {checked && <CheckCircle2 className="h-3 w-3" />}
                    </span>
                    <span>{tool.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label htmlFor="pledge-ai-description" className="font-mm-ui font-medium text-mm-heading">
                Mô tả phương thức sử dụng AI
                {selfContributionPct < 100
                  ? " (Bắt buộc tối thiểu 20 ký tự)"
                  : " (Không bắt buộc khi dùng 0% AI)"}
              </label>
              <span className={clsx("font-mm-data text-[11px]", yellowDescriptionTooShort ? "text-mm-danger" : "text-mm-text-muted")}>
                {usageDescription.trim().length} ký tự
              </span>
            </div>
            <textarea
              id="pledge-ai-description"
              rows={3}
              value={usageDescription}
              onChange={(e) => onChangeDescription(e.target.value)}
              placeholder="Nêu rõ công đoạn bạn sử dụng AI hỗ trợ, cách kiểm chứng và phần nội dung do bạn tự triển khai..."
              className={clsx(
                "w-full rounded-mm-btn border bg-mm-bg p-3 font-mm-ui text-xs text-mm-heading focus:outline-none focus:ring-2 focus:ring-mm-blue-hover/25",
                yellowDescriptionTooShort ? "border-mm-danger" : "border-mm-border"
              )}
            />
            {yellowDescriptionTooShort && (
              <p className="font-mm-ui text-xs text-mm-danger">
                Khi khai báo có sử dụng AI (&gt; 0%), vui lòng mô tả ngắn gọn cách sử dụng (tối thiểu 20 ký tự).
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
};
