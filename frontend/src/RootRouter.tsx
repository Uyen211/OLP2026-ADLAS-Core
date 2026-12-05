// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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
import { BrowserRouter, Route, Routes } from "react-router-dom";

const App = React.lazy(() => import("./App").then((m) => ({ default: m.App })));
const MainApp = React.lazy(() =>
  import("./apps/main-app/MainApp").then((m) => ({ default: m.MainApp }))
);

export const RootRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <React.Suspense fallback={<div className="min-h-screen bg-[#F5FBFD]" />}>
        <Routes>
          <Route path="/admin/*" element={<App />} />
          <Route path="/*" element={<MainApp />} />
        </Routes>
      </React.Suspense>
    </BrowserRouter>
  );
};
