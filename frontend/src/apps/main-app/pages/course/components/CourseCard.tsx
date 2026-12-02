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
import { Target, Users } from "lucide-react";
import { Badge, Card, type BadgeVariant } from "../../../../../components/ui";
import type { CourseStatus, CourseSummary } from "../../../../../types/course";

interface CourseCardProps {
  course: CourseSummary;
  statusMeta: { label: string; variant: BadgeVariant };
  onOpen: (course: CourseSummary) => void;
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, statusMeta, onOpen }) => {
  return (
    <Card
      interactive
      variant={course.is_template ? "accent" : "default"}
      onClick={() => onOpen(course)}
      className="flex flex-col justify-between min-h-[210px] relative overflow-hidden group"
    >
      <div
        className={`absolute top-0 left-0 right-0 h-1 ${
          course.is_template ? "bg-[#F58B05]" : "bg-[#7FBBDD]"
        }`}
        aria-hidden="true"
      />

      <div className="space-y-3 pt-1">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] bg-[#EAF6FA] border border-[#7FBBDD]/60 font-mono text-xs font-bold text-[#0F2236] tabular-nums">
            {course.course_code} · {course.section_code}
          </span>
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
        </div>

        <div>
          <h2 className="font-display text-base font-bold text-[#0F2236] group-hover:text-[#2A6E94] line-clamp-2 transition-colors">
            {course.name}
          </h2>
          <p className="text-xs text-[#4A5F75] mt-1 font-mono tabular-nums">
            {course.semester} · {course.credits} tín chỉ
          </p>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[rgba(15,34,54,0.08)] flex items-center justify-between text-xs font-semibold text-[#4A5F75]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Users className="w-3.5 h-3.5 text-[#2A6E94]" aria-hidden="true" />
          {course.student_count} SV
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Target className="w-3.5 h-3.5 text-[#F58B05]" aria-hidden="true" />
          {course.lo_count} LO
        </span>
      </div>
    </Card>
  );
};
export type { CourseStatus };
