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
import type { AssignmentSummaryItem } from "../../../../../types/assessment";
import type { QuizSummaryResponse } from "../../../../../types/examination";
import { CourseAssignmentsHub } from "../components/CourseAssignmentsHub";

export interface CourseAssessmentsViewProps {
  courseId: string;
  assignments: AssignmentSummaryItem[];
  quizzes: QuizSummaryResponse[];
  hubFilter: "ALL" | "ASSIGNMENT" | "QUIZ";
  canEdit: boolean;
  isInstructor: boolean;
  publishingAssignmentId: string | null;
  onChangeFilter: (next: "ALL" | "ASSIGNMENT" | "QUIZ") => void;
  onOpenCreateAssignment: () => void;
  onEditAssignment: (id: string) => void;
  onPublishAssignment: (id: string) => void;
}

export const CourseAssessmentsView: React.FC<CourseAssessmentsViewProps> = (props) => {
  return <CourseAssignmentsHub {...props} />;
};
