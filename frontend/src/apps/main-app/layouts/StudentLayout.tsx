// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { CourseWorkspaceLayout } from "./CourseWorkspaceLayout";

export interface StudentLayoutProps {
  children: React.ReactNode;
}

export const StudentLayout: React.FC<StudentLayoutProps> = ({ children }) => {
  return <CourseWorkspaceLayout>{children}</CourseWorkspaceLayout>;
};
