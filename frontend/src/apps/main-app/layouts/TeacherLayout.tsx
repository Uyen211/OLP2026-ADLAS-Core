/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { CourseWorkspaceLayout } from "./CourseWorkspaceLayout";

export interface TeacherLayoutProps {
  children: React.ReactNode;
}

export const TeacherLayout: React.FC<TeacherLayoutProps> = ({ children }) => {
  return <CourseWorkspaceLayout>{children}</CourseWorkspaceLayout>;
};
