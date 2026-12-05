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

import React from "react";
import type { CourseDetail, LOResponse } from "../../../../../types/course";
import { StudentDashboard } from "../StudentDashboard";
import { CourseLoSection } from "../components/CourseLoSection";
import { CourseSyllabusSection } from "../components/CourseSyllabusSection";

export interface CourseOverviewViewProps {
  course: CourseDetail;
  name: string;
  credits: number;
  syllabusHtml: string;
  canEdit: boolean;
  savingSyllabus: boolean;
  reordering: boolean;
  onNameChange: (val: string) => void;
  onCreditsChange: (val: number) => void;
  onSyllabusChange: (val: string) => void;
  onOpenImportTemplate: () => void;
  onSaveSyllabus: (e: React.FormEvent) => void;
  onAddLo: () => void;
  onMoveLo: (idx: number, dir: -1 | 1) => void;
  onEditLo: (lo: LOResponse) => void;
  onDeleteLo: (lo: LOResponse) => void;
}

export const CourseOverviewView: React.FC<CourseOverviewViewProps> = ({
  course,
  name,
  credits,
  syllabusHtml,
  canEdit,
  savingSyllabus,
  reordering,
  onNameChange,
  onCreditsChange,
  onSyllabusChange,
  onOpenImportTemplate,
  onSaveSyllabus,
  onAddLo,
  onMoveLo,
  onEditLo,
  onDeleteLo,
}) => {
  return (
    <div className="space-y-6">
      {course.my_role === "STUDENT" && <StudentDashboard key={course.id} courseId={course.id} />}

      {/* Phân khu 1: Mục tiêu học tập (LO) & Dải phổ 6 mức Bloom */}
      <CourseLoSection
        learningObjectives={course.learning_objectives}
        canEdit={canEdit}
        reordering={reordering}
        onAddLo={onAddLo}
        onMoveLo={onMoveLo}
        onEditLo={onEditLo}
        onDeleteLo={onDeleteLo}
      />

      {/* Phân khu 2: Đề cương chi tiết môn học (Lộ trình thực hiện) */}
      <CourseSyllabusSection
        courseCode={course.course_code}
        name={name}
        credits={credits}
        syllabusHtml={syllabusHtml}
        canEdit={canEdit}
        savingSyllabus={savingSyllabus}
        onNameChange={onNameChange}
        onCreditsChange={onCreditsChange}
        onSyllabusChange={onSyllabusChange}
        onOpenImportTemplate={onOpenImportTemplate}
        onSubmit={onSaveSyllabus}
      />
    </div>
  );
};
