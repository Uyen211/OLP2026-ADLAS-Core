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

import React, { useEffect, useRef } from "react";
import { KnowledgeSanctuary } from "./KnowledgeSanctuary";

interface LandingSkyCanvasProps {
  warped: boolean;
  storyStage: number;
}

export const LandingSkyCanvas: React.FC<LandingSkyCanvasProps> = ({ warped, storyStage }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sanctuaryRef = useRef<KnowledgeSanctuary | null>(null);
  const prevStageRef = useRef(storyStage);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      const sanctuary = new KnowledgeSanctuary(el);
      sanctuaryRef.current = sanctuary;
      return () => {
        sanctuary.dispose();
        sanctuaryRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    sanctuaryRef.current?.setHoverTransition(warped);
  }, [warped]);

  useEffect(() => {
    if (prevStageRef.current !== storyStage) {
      prevStageRef.current = storyStage;
      if (sanctuaryRef.current) {
        sanctuaryRef.current.scrollVelocity += 0.006;
      }
    }
  }, [storyStage]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
      style={{
        background: "linear-gradient(180deg, #0847b8 0%, #1372dc 32%, #42a5ee 64%, #a6ddfa 100%)",
      }}
    />
  );
};
