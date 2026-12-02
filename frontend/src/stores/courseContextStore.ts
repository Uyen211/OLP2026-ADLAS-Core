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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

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
