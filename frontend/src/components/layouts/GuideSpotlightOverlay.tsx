// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { create } from "zustand";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";
import { resolveHelpTopic } from "./helpContent";

interface GuideTourState {
  active: boolean;
  stepIndex: number;
  startTour: (startAt?: number) => void;
  setStepIndex: (index: number) => void;
  stopTour: () => void;
}

export const useGuideTourStore = create<GuideTourState>((set) => ({
  active: false,
  stepIndex: 0,
  startTour: (startAt = 0) => set({ active: true, stepIndex: startAt }),
  setStepIndex: (stepIndex) => set({ stepIndex }),
  stopTour: () => set({ active: false, stepIndex: 0 }),
}));

interface PinRect {
  stepNumber: number;
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(selector?: string): HTMLElement | null {
  if (!selector) return null;
  const parts = selector.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    try {
      const candidates = Array.from(document.querySelectorAll<HTMLElement>(part));
      const visible = candidates.find((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 8 && rect.height > 8;
      });
      if (visible) return visible;
    } catch {
      // ignore invalid selector fragments
    }
  }
  return null;
}

export const GuideSpotlightOverlay: React.FC = () => {
  const { pathname, search } = useLocation();
  const { active, stepIndex, setStepIndex, stopTour } = useGuideTourStore();
  const topic = resolveHelpTopic(pathname, search);
  const steps = topic.steps;
  const safeIdx = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[safeIdx];

  const [pins, setPins] = useState<PinRect[]>([]);
  const [activeRect, setActiveRect] = useState<PinRect | null>(null);

  useEffect(() => {
    stopTour();
  }, [pathname, search, stopTour]);

  useEffect(() => {
    if (!active) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stopTour();
      if (e.key === "ArrowRight") setStepIndex(Math.min(steps.length - 1, safeIdx + 1));
      if (e.key === "ArrowLeft") setStepIndex(Math.max(0, safeIdx - 1));
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [active, safeIdx, steps.length, setStepIndex, stopTour]);

  useEffect(() => {
    if (!active || !currentStep) {
      setPins([]);
      setActiveRect(null);
      return;
    }

    const activeEl = findVisibleTarget(currentStep.selector);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    }

    const measure = () => {
      const nextPins: PinRect[] = [];
      let foundActive: PinRect | null = null;

      steps.forEach((step, idx) => {
        const el = findVisibleTarget(step.selector);
        if (!el) return;
        const r = el.getBoundingClientRect();
        let top = r.top;
        let left = r.left;
        while (
          nextPins.some((p) => Math.abs(p.top - top) < 18 && Math.abs(p.left - left) < 18)
        ) {
          left += 26;
        }
        const pin: PinRect = {
          stepNumber: idx + 1,
          top,
          left,
          width: r.width,
          height: r.height,
        };
        nextPins.push(pin);
        if (idx === safeIdx) {
          foundActive = {
            stepNumber: idx + 1,
            top: r.top,
            left: r.left,
            width: r.width,
            height: r.height,
          };
        }
      });

      setPins(nextPins);
      setActiveRect(foundActive);
    };

    const timer1 = window.setTimeout(measure, 120);
    const timer2 = window.setTimeout(measure, 420);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [active, safeIdx, currentStep, steps]);

  if (!active || !currentStep) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" aria-live="polite">
      {/* Spotlight frame around the active region */}
      {activeRect && (
        <div
          className="fixed rounded-[16px] border-2 border-[#0284C7] bg-[#0284C7]/[0.06] shadow-[0_0_0_4px_rgba(2,132,199,0.2)] transition-all duration-200"
          style={{
            top: Math.max(4, activeRect.top - 6),
            left: Math.max(4, activeRect.left - 6),
            width: activeRect.width + 12,
            height: activeRect.height + 12,
          }}
        />
      )}

      {/* Numbered pins 1, 2, 3... on each matched region */}
      {pins.map((pin) => {
        const isCurrent = pin.stepNumber === safeIdx + 1;
        return (
          <button
            key={pin.stepNumber}
            type="button"
            onClick={() => setStepIndex(pin.stepNumber - 1)}
            title={`Bước ${pin.stepNumber}: ${steps[pin.stepNumber - 1]?.title ?? ""}`}
            className={`pointer-events-auto fixed flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold shadow-lg transition-transform ${
              isCurrent
                ? "scale-110 bg-[#0284C7] text-white ring-4 ring-white"
                : "bg-white text-[#0284C7] border-2 border-[#0284C7] hover:scale-105"
            }`}
            style={{
              top: Math.max(8, pin.top - 12),
              left: Math.max(8, pin.left - 12),
            }}
          >
            {pin.stepNumber}
          </button>
        );
      })}

      {/* Floating step-by-step instruction card */}
      <div className="pointer-events-auto fixed bottom-5 left-1/2 -translate-x-1/2 w-[min(36rem,calc(100vw-2rem))] rounded-[20px] bg-white/95 backdrop-blur-xl border border-[#7DD3FC] shadow-[0_24px_60px_-14px_rgba(2,132,199,0.35)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0369A1]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bước {safeIdx + 1} / {steps.length}</span>
            </span>
            <h3 className="font-display text-sm font-bold text-[#0F172A]">
              {currentStep.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={stopTour}
            aria-label="Thoát hướng dẫn trên trang"
            title="Đóng hướng dẫn (Esc)"
            className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-1.5 text-xs leading-relaxed">
          <p className="text-[#0F172A]">
            <strong className="text-[#0284C7]">Thao tác:</strong> {currentStep.action}
          </p>
          <p className="text-[#475569]">
            <strong>Công dụng:</strong> {currentStep.purpose}
          </p>
          {!activeRect && (
            <p className="text-[11px] font-medium text-[#B45309]">
              Vùng thao tác này hiện đang ẩn hoặc nằm trong hộp thoại/tab khác.
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[rgba(15,23,42,0.08)]">
          <div className="flex items-center gap-1.5">
            {steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Chuyển đến bước ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIdx ? "w-5 bg-[#0284C7]" : "w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setStepIndex(Math.max(0, safeIdx - 1))}
              className="inline-flex items-center gap-1 rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Trước</span>
            </button>
            {safeIdx < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIndex(safeIdx + 1)}
                className="inline-flex items-center gap-1 rounded-[10px] bg-[#0284C7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
              >
                <span>Tiếp theo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={stopTour}
                className="inline-flex items-center gap-1 rounded-[10px] bg-[#2E7D5B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#236347]"
              >
                <span>Hoàn tất</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
