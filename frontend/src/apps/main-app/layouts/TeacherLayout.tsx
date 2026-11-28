/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { useParams } from "react-router-dom";
import { AppFooter } from "./AppFooter";
import { AppSidebar } from "./AppSidebar";
import { AppTopNav } from "./AppTopNav";
import { CourseSubNav } from "./CourseSubNav";

export interface TeacherLayoutProps {
  children: React.ReactNode;
}

export const TeacherLayout: React.FC<TeacherLayoutProps> = ({ children }) => {
  const { courseId } = useParams<{ courseId?: string }>();

  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] flex flex-col edu-dot-grid">
      <AppTopNav />
      {courseId && <CourseSubNav courseId={courseId} activeSegment="roster" />}
      <div className="flex flex-1 min-h-0">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0 justify-between">
          <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8">{children}</main>
          <AppFooter />
        </div>
      </div>
    </div>
  );
};
