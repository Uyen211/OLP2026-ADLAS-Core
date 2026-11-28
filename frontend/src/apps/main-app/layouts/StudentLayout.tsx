/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { AppFooter } from "./AppFooter";
import { AppTopNav } from "./AppTopNav";

export interface StudentLayoutProps {
  children: React.ReactNode;
}

export const StudentLayout: React.FC<StudentLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] flex flex-col justify-between edu-dot-grid">
      <div>
        <AppTopNav />
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
      <AppFooter />
    </div>
  );
};
