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
import { useLocation } from "react-router-dom";
import { create } from "zustand";
import { CheckCircle2, HelpCircle, Lightbulb } from "lucide-react";
import { SlideOverDrawer } from "../ui/Drawer";
import { resolveHelpTopic } from "./helpContent";

interface HelpHintsState {
  showHints: boolean;
  toggleHints: () => void;
}

const readInitialHints = (): boolean => {
  try {
    return window.localStorage.getItem("adlas-show-hints") !== "0";
  } catch {
    return true;
  }
};

export const useHelpHintsStore = create<HelpHintsState>((set) => ({
  showHints: readInitialHints(),
  toggleHints: () =>
    set((state) => {
      const next = !state.showHints;
      try {
        window.localStorage.setItem("adlas-show-hints", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return { showHints: next };
    }),
}));

export interface HelpTriggerButtonProps {
  onClick: () => void;
}

export const HelpTriggerButton: React.FC<HelpTriggerButtonProps> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="Mở trợ giúp theo ngữ cảnh"
    title="Trợ giúp hướng dẫn thao tác cho màn hình này"
    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(2,132,199,0.16)] bg-white/75 text-[#475569] shadow-xs transition-colors hover:bg-white hover:border-[#7DD3FC] hover:text-[#0284C7]"
  >
    <HelpCircle className="h-4 w-4" aria-hidden="true" />
  </button>
);

export interface HelpDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpDrawer: React.FC<HelpDrawerProps> = ({ isOpen, onClose }) => {
  const { pathname, search } = useLocation();
  const { showHints, toggleHints } = useHelpHintsStore();
  const topic = resolveHelpTopic(pathname, search);

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={topic.title}
      subtitle="Hướng dẫn thao tác nhanh theo ngữ cảnh màn hình hiện tại"
      width="md"
    >
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-[#334155] rounded-[14px] border border-[#BAE6FD]/70 bg-[#F0F9FF]/75 p-4">
          {topic.summary}
        </p>

        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Quy trình thao tác từng bước
          </h3>
          <ol className="space-y-2.5">
            {topic.steps.map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-3 text-sm text-[#0F172A]"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E0F2FE] text-xs font-bold text-[#0369A1]">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {topic.shortcuts.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
              <Lightbulb className="h-3.5 w-3.5 text-[#B47B1E]" aria-hidden="true" />
              <span>Lưu ý &amp; Mẹo sử dụng</span>
            </h3>
            <ul className="space-y-2">
              {topic.shortcuts.map((tip, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-[12px] border border-[#FDE68A]/70 bg-[#FFFBEB]/75 px-3.5 py-2.5 text-xs leading-relaxed text-[#78350F]"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B47B1E]" aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="pt-4 border-t border-[rgba(15,23,42,0.08)]">
          <label className="flex items-center justify-between gap-3 cursor-pointer rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/75 px-3.5 py-3">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">Hiển thị gợi ý thao tác</p>
              <p className="text-xs text-[#64748B]">
                Tắt tùy chọn này nếu bạn đã thành thạo quy trình trên ADLAS.
              </p>
            </div>
            <input
              type="checkbox"
              checked={showHints}
              onChange={toggleHints}
              className="h-4 w-4 rounded accent-[#0284C7]"
            />
          </label>
        </section>
      </div>
    </SlideOverDrawer>
  );
};
