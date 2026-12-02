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
import { Bot, CheckCircle2 } from "lucide-react";
import { AI_TOOL_OPTIONS } from "../hooks/useAssignmentDetail";

interface SubmissionFormAiSectionProps {
  normalizedAiPolicy: string;
  selfContributionPct: number;
  selectedAiTools: string[];
  aiUsageDescription: string;
  formErrors: Record<string, string>;
  onChangeSelfPct: (v: number) => void;
  onToggleTool: (id: string) => void;
  onChangeDescription: (v: string) => void;
  onClearError: (key: string) => void;
}

export const SubmissionFormAiSection: React.FC<SubmissionFormAiSectionProps> = ({
  normalizedAiPolicy: _normalizedAiPolicy, selfContributionPct, selectedAiTools, aiUsageDescription, formErrors,
  onChangeSelfPct, onToggleTool, onChangeDescription, onClearError,
}) => {
  return (
    <>
              {/* AI Disclosure Section - Clean & Sober Design */}
              <div className="rounded-2xl border border-[#e5e7eb] bg-[#fcfdfe] p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-2.5 border-b border-[#f3f4f6] pb-3">
                  <div className="rounded-lg bg-gray-100 p-2 text-mm-dark">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-mm-display text-sm font-bold text-mm-dark">
                      Bảng Tự Khai Báo Sử Dụng AI (AI Disclosure)
                    </h3>
                    <p className="text-[11px] text-[#6b7280]">
                      Minh bạch công cụ AI hỗ trợ theo quy chuẩn khảo thí OLP 2026
                    </p>
                  </div>
                </div>

                {/* Contribution Slider */}
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-mm-dark">
                      Mức độ tự thực hiện của bạn:
                    </span>
                    <span className="font-mm-mono font-semibold text-mm-blue-deep bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 rounded-full">
                      {selfContributionPct}% Tự làm ({100 - selfContributionPct}% AI hỗ trợ)
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={selfContributionPct}
                    onChange={(e) => onChangeSelfPct(Number(e.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-mm-blue-primary"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-[#9ca3af]">
                    <span>0% (Hoàn toàn AI)</span>
                    <span>50% (Đồng sáng tạo)</span>
                    <span>100% (Tự viết hoàn toàn)</span>
                  </div>
                </div>

                {/* AI Tools Checkboxes */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-mm-dark">
                    Các công cụ AI bạn đã sử dụng:
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {AI_TOOL_OPTIONS.map((tool) => {
                      const checked = selectedAiTools.includes(tool.id);
                      return (
                        <button
                          type="button"
                          key={tool.id}
                          onClick={() => onToggleTool(tool.id)}
                          className={clsx(
                            "flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs transition-colors",
                            checked
                              ? "border-mm-blue-primary bg-[#eff6ff] text-mm-blue-deep font-medium"
                              : "border-[#e5e7eb] bg-white text-[#4b5563] hover:bg-gray-50"
                          )}
                        >
                          <div
                            className={clsx(
                              "flex h-4 w-4 items-center justify-center rounded border",
                              checked
                                ? "border-mm-blue-primary bg-mm-blue-primary text-white"
                                : "border-gray-300 bg-white"
                            )}
                          >
                            {checked && <CheckCircle2 className="h-3 w-3 stroke-[3]" />}
                          </div>
                          <span>{tool.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Usage Description */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label className="font-medium text-mm-dark">
                      Giải trình phương thức dùng AI &amp; Prompt chính{" "}
                      {selfContributionPct === 100 && selectedAiTools.length === 0
                        ? "(Tùy chọn khi tự viết 100%):"
                        : "(Tối thiểu 20 ký tự):"}
                    </label>
                    <span
                      className={clsx(
                        "font-mm-mono text-[11px]",
                        selfContributionPct === 100 && selectedAiTools.length === 0
                          ? "text-[#15803d]"
                          : aiUsageDescription.trim().length >= 20
                            ? "text-[#15803d]"
                            : "text-rose-600 font-medium"
                      )}
                    >
                      {aiUsageDescription.trim().length} / 20 ký tự
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={aiUsageDescription}
                    onChange={(e) => {
                      onChangeDescription(e.target.value);
                      if (e.target.value.trim().length >= 20) {
                        onClearError("aiDescription");
                      }
                    }}
                    placeholder="Mô tả cụ thể bạn dùng AI ở phần nào, prompt chính bạn đã nhập, và cách bạn kiểm chứng kết quả..."
                    className={clsx(
                      "w-full rounded-xl border bg-white p-3 text-xs font-mm-ui text-mm-dark transition-colors focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20",
                      formErrors.aiDescription ? "border-rose-400" : "border-[#e5e7eb]"
                    )}
                  />
                  {formErrors.aiDescription && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.aiDescription}</p>
                  )}
                </div>
              </div>

    </>
  );
};
