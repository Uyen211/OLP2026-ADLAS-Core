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

import React, { useEffect, useRef } from "react";
import type { CourseSummary } from "../../../../../types/course";

export interface CourseMorphState {
  course: CourseSummary;
  rect: DOMRect;
}

export interface CourseMorphOverlayProps {
  morph: CourseMorphState | null;
  onComplete: (course: CourseSummary) => void;
}

/**
 * Morphing frosted glass sheet expansion inspired by morphingCourses.md:
 * expands seamlessly from the clicked CourseCard's exact bounding rect
 * (clip-path inset + gentle straighten from -3deg to 0deg) into the course workspace.
 */
export const CourseMorphOverlay: React.FC<CourseMorphOverlayProps> = ({
  morph,
  onComplete,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLDivElement | null>(null);
  const metaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!morph) return;
    const sheet = sheetRef.current;
    if (!sheet) {
      onComplete(morph.course);
      return;
    }

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || typeof sheet.animate !== "function") {
      onComplete(morph.course);
      return;
    }

    const { rect } = morph;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = Math.max(0, rect.top);
    const left = Math.max(0, rect.left);
    const right = Math.max(0, vw - rect.right);
    const bottom = Math.max(0, vh - rect.bottom);
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    sheet.style.transformOrigin = `${originX}px ${originY}px`;

    const sheetAnim = sheet.animate(
      [
        {
          clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 22px)`,
          transform: "rotate(-2.5deg) scale(0.99)",
        },
        {
          clipPath: "inset(0px 0px 0px 0px round 0px)",
          transform: "rotate(0deg) scale(1)",
        },
      ],
      {
        duration: 460,
        easing: "cubic-bezier(0.76, 0, 0.18, 1)",
        fill: "forwards",
      }
    );

    metaRef.current?.animate(
      [
        { transform: "translateY(115%)" },
        { transform: "translateY(0%)" },
      ],
      {
        duration: 360,
        delay: 140,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        fill: "both",
      }
    );

    titleRef.current?.animate(
      [
        { transform: "translateY(115%)" },
        { transform: "translateY(0%)" },
      ],
      {
        duration: 380,
        delay: 190,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        fill: "both",
      }
    );

    const timer = window.setTimeout(() => {
      onComplete(morph.course);
    }, 450);

    return () => {
      window.clearTimeout(timer);
      sheetAnim.cancel();
    };
  }, [morph, onComplete]);

  if (!morph) return null;

  return (
    <div
      ref={sheetRef}
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none flex items-center justify-center adlas-canvas-bg"
    >
      <div className="glass-surface-3 rounded-[28px] px-10 py-8 max-w-xl w-[90%] text-center space-y-3">
        <div className="overflow-hidden">
          <div
            ref={metaRef}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E0F2FE]/90 border border-[#BAE6FD] font-mono text-xs font-bold text-[#0369A1]"
          >
            {morph.course.course_code} · {morph.course.section_code} · {morph.course.semester}
          </div>
        </div>
        <div className="overflow-hidden">
          <div ref={titleRef} className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {morph.course.name}
          </div>
        </div>
      </div>
    </div>
  );
};
