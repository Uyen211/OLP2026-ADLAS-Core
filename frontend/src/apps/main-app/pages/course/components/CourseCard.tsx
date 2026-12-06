// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useRef } from "react";
import { ArrowUpRight, Bookmark, Target, Users } from "lucide-react";
import { Badge, CometProgressBar, type BadgeVariant } from "../../../../../components/ui";
import type { CourseStatus, CourseSummary } from "../../../../../types/course";

interface CourseCardProps {
  course: CourseSummary;
  statusMeta: { label: string; variant: BadgeVariant };
  onOpen: (course: CourseSummary, rect?: DOMRect) => void;
}

type SceneTheme = {
  skyGradient: string;
  accentColor: string;
  ribbonBg: string;
  motif: "clouds" | "meadow" | "comet" | "sunlit";
};

const THEMES: SceneTheme[] = [
  {
    skyGradient: "from-[#E0F2FE] via-[#F0F9FF] to-[#FFFBEB]/80",
    accentColor: "#0284C7",
    ribbonBg: "bg-[#0284C7]",
    motif: "clouds",
  },
  {
    skyGradient: "from-[#ECFDF5] via-[#E0F2FE]/80 to-[#FEF3C7]/60",
    accentColor: "#2E7D5B",
    ribbonBg: "bg-[#2E7D5B]",
    motif: "meadow",
  },
  {
    skyGradient: "from-[#EEF2FF] via-[#E0F2FE] to-[#F8FAFC]",
    accentColor: "#4F6BD8",
    ribbonBg: "bg-[#4F6BD8]",
    motif: "comet",
  },
  {
    skyGradient: "from-[#FFFBEB] via-[#FEF3C7]/65 to-[#E0F2FE]/70",
    accentColor: "#C98A2C",
    ribbonBg: "bg-[#C98A2C]",
    motif: "sunlit",
  },
];

function pickTheme(course: CourseSummary): SceneTheme {
  if (course.is_template) return THEMES[3];
  let hash = 0;
  const key = course.course_code || course.id;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  return THEMES[Math.abs(hash) % THEMES.length];
}

const SceneIllustration: React.FC<{ theme: SceneTheme }> = ({ theme }) => {
  return (
    <svg
      viewBox="0 0 320 76"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full pointer-events-none opacity-80"
      aria-hidden="true"
    >
      {theme.motif === "clouds" && (
        <>
          <circle cx="272" cy="20" r="18" fill="rgba(255,255,255,0.85)" />
          <path
            d="M0 58 Q60 36 125 54 T255 48 T320 56 L320 76 L0 76 Z"
            fill="rgba(255,255,255,0.65)"
          />
          <path
            d="M170 30 Q188 18 206 30 Q222 24 234 36 L160 36 Z"
            fill="rgba(255,255,255,0.75)"
          />
        </>
      )}
      {theme.motif === "meadow" && (
        <>
          <circle cx="52" cy="20" r="14" fill="rgba(253,230,138,0.65)" />
          <path
            d="M0 54 Q95 32 185 52 T320 44 L320 76 L0 76 Z"
            fill="rgba(60,157,42,0.12)"
          />
          <path
            d="M0 64 Q120 48 240 62 T320 56 L320 76 L0 76 Z"
            fill="rgba(255,255,255,0.65)"
          />
        </>
      )}
      {theme.motif === "comet" && (
        <>
          <line
            x1="215"
            y1="12"
            x2="292"
            y2="34"
            stroke="rgba(79,107,216,0.35)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="292" cy="34" r="3.5" fill="#4F6BD8" opacity="0.65" />
          <circle cx="72" cy="22" r="2" fill="#0284C7" opacity="0.45" />
          <circle cx="136" cy="14" r="1.5" fill="#4F6BD8" opacity="0.45" />
          <path
            d="M0 60 Q90 42 180 58 T320 52 L320 76 L0 76 Z"
            fill="rgba(255,255,255,0.68)"
          />
        </>
      )}
      {theme.motif === "sunlit" && (
        <>
          <circle cx="268" cy="22" r="22" fill="rgba(241,166,86,0.28)" />
          <circle cx="268" cy="22" r="12" fill="rgba(255,255,255,0.85)" />
          <path
            d="M0 56 Q80 42 165 56 T320 48 L320 76 L0 76 Z"
            fill="rgba(255,255,255,0.68)"
          />
        </>
      )}
    </svg>
  );
};

export const CourseCard: React.FC<CourseCardProps> = ({ course, statusMeta, onOpen }) => {
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const theme = pickTheme(course);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const tiltEl = tiltRef.current;
    const surfaceEl = surfaceRef.current;
    if (!tiltEl || !surfaceEl) return;
    const rect = surfaceEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const rx = ((y - rect.height / 2) / (rect.height / 2)) * -5.5;
    const ry = ((x - rect.width / 2) / (rect.width / 2)) * 6.5;

    tiltEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-5px)`;
    surfaceEl.style.setProperty("--mx", `${x.toFixed(0)}px`);
    surfaceEl.style.setProperty("--my", `${y.toFixed(0)}px`);
  };

  const handleMouseLeave = () => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = "rotateX(0deg) rotateY(0deg) translateY(0px)";
    }
  };

  const handleTriggerOpen = () => {
    const rect = surfaceRef.current?.getBoundingClientRect();
    onOpen(course, rect);
  };

  const loProgress = Math.min(100, Math.max(18, course.lo_count * 16));

  return (
    <div
      className="sky-card-stage group cursor-pointer"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleTriggerOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTriggerOpen();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Mở môn học ${course.name}`}
    >
      <div ref={tiltRef} className="sky-card-tilt">
        {/* Two frosted Shinkai/Ghibli backing sheets fanning gently on hover */}
        <div className="sky-sheet-back-2" aria-hidden="true" />
        <div className="sky-sheet-back-1" aria-hidden="true" />

        {/* Main Frosted Glass Card */}
        <div
          ref={surfaceRef}
          className="relative z-[2] rounded-[22px] glass-surface-2 min-h-[246px] flex flex-col justify-between overflow-hidden transition-[border-color,box-shadow] duration-300 group-hover:border-[#7DD3FC] group-hover:shadow-[var(--shadow-glass-hover)]"
        >
          {/* Sun Lens Flare Glint tracking cursor */}
          <div className="lens-flare-glint" aria-hidden="true" />

          {/* Atmospheric Watercolor Scene Strip */}
          <div className={`relative h-[74px] px-5 pt-3.5 bg-gradient-to-br ${theme.skyGradient} border-b border-white/75 overflow-hidden`}>
            <SceneIllustration theme={theme} />

            {/* Hanging Ghibli Bookmark Ribbon */}
            <div
              className={`absolute right-4 top-0 w-7 h-9 rounded-b-[8px] ${theme.ribbonBg} text-white flex items-end justify-center pb-1.5 shadow-xs transition-transform duration-300 origin-top group-hover:scale-y-110`}
              aria-hidden="true"
            >
              <Bookmark className="w-3.5 h-3.5" />
            </div>

            <div className="relative z-10 flex items-center justify-between gap-2 pr-9">
              <span className="inline-flex items-center px-2.5 py-1 rounded-[10px] bg-white/88 backdrop-blur-md border border-white text-xs font-mono font-bold text-[#0F172A] tabular-nums shadow-2xs">
                {course.course_code} · {course.section_code}
              </span>
              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            </div>
          </div>

          {/* Card Body */}
          <div className="relative z-10 p-5 pt-4 flex-1 flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-display text-[17px] leading-snug font-bold text-[#0F172A] group-hover:text-[#0284C7] line-clamp-2 transition-colors">
                {course.name}
              </h2>
              <p className="text-xs text-[#64748B] mt-1.5 font-mono tabular-nums">
                {course.semester} · {course.credits} tín chỉ
              </p>
            </div>

            <div className="space-y-3">
              <CometProgressBar
                value={loProgress}
                tone={course.is_template ? "warning" : "primary"}
                size="sm"
              />

              <div className="pt-2.5 border-t border-[rgba(15,23,42,0.07)] flex items-center justify-between text-xs font-semibold text-[#475569]">
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                    {course.student_count} sinh viên
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Target className="w-3.5 h-3.5 text-[#2E7D5B]" aria-hidden="true" />
                    {course.lo_count} chuẩn đầu ra
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E0F2FE]/0 text-[#0284C7] group-hover:bg-[#E0F2FE]/90 transition-all duration-200">
                  <span className="text-[11px] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">
                    Mở lớp
                  </span>
                  <ArrowUpRight
                    className="w-4 h-4 text-[#64748B] group-hover:text-[#0284C7] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export type { CourseStatus };
