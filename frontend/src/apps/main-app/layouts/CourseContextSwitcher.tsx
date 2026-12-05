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

import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, Check, ChevronDown } from "lucide-react";
import { useAuthStore } from "../../../stores/authStore";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import type { ContextualRole } from "../../../types/course";
import { RoleBadge } from "../components/RoleBadge";

export const CourseContextSwitcher: React.FC = () => {
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.me);
  const { activeCourseId, activeCourseName, setActiveCourse } =
    useCourseContextStore();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const courseRoles = me?.course_roles ?? [];

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  if (courseRoles.length === 0) return null;

  const activeEntry = courseRoles.find((c) => c.course_id === activeCourseId);
  const displayLabel =
    activeCourseName ||
    activeEntry?.course_name ||
    activeEntry?.course_code ||
    "Chuyển môn học";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Chuyển nhanh sang môn học khác"
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex max-w-[230px] items-center gap-2 rounded-full border border-[rgba(2,132,199,0.16)] bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#0F172A] shadow-xs transition-colors hover:bg-white hover:border-[#7DD3FC]"
      >
        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
        <span className="truncate">{displayLabel}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Chuyển ngữ cảnh môn học"
          className="animate-popover-in absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-[18px] bg-white/95 backdrop-blur-xl border border-[rgba(15,23,42,0.1)] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.2)] p-2"
        >
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] border-b border-[rgba(2,132,199,0.1)] mb-1">
            Chọn môn học để chuyển ngữ cảnh
          </div>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {courseRoles.map((entry) => {
              const isSelected = entry.course_id === activeCourseId;
              return (
                <button
                  key={entry.course_id}
                  type="button"
                  onClick={() => {
                    setActiveCourse({
                      courseId: entry.course_id,
                      role: entry.role as ContextualRole,
                      courseName: entry.course_name ?? entry.course_code ?? null,
                    });
                    setOpen(false);
                    navigate(`/courses/${entry.course_id}`);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-mm-panel px-3 py-2 text-left transition-colors hover:bg-mm-divider/70"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mm-ui text-sm font-medium text-mm-heading">
                      {entry.course_name || entry.course_code || "Môn học"}
                    </p>
                    {entry.course_code && (
                      <p className="font-mm-data text-xs text-mm-text-muted">
                        {entry.course_code}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <RoleBadge role={entry.role} />
                    {isSelected && <Check className="h-4 w-4 text-mm-blue-primary" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
