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
import type { CourseDetail } from "../../../../../types/course";
import { CourseMaterialsTab } from "../../learning/CourseMaterialsTab";

export interface CourseMaterialsViewProps {
  course: CourseDetail;
  canEdit: boolean;
}

export const CourseMaterialsView: React.FC<CourseMaterialsViewProps> = ({
  course,
  canEdit,
}) => {
  return (
    <CourseMaterialsTab
      courseId={course.id}
      canEdit={canEdit}
      socraticRole={course.my_role}
      availableLos={course.learning_objectives}
    />
  );
};
