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

import { create } from "zustand";
import type { ContextualRole } from "../types/course";

interface CourseContextState {
  activeCourseId: string | null;
  activeRole: ContextualRole | null;
  activeCourseName: string | null;
  setActiveCourse: (params: {
    courseId: string;
    role: ContextualRole | null;
    courseName?: string | null;
  }) => void;
  clearActiveCourse: () => void;
}

export const useCourseContextStore = create<CourseContextState>((set) => ({
  activeCourseId: null,
  activeRole: null,
  activeCourseName: null,
  setActiveCourse: ({ courseId, role, courseName }) =>
    set({
      activeCourseId: courseId,
      activeRole: role,
      activeCourseName: courseName ?? null,
    }),
  clearActiveCourse: () =>
    set({
      activeCourseId: null,
      activeRole: null,
      activeCourseName: null,
    }),
}));
