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

import React, { useEffect, useRef } from "react";

export type SkyMode = "twilight" | "daylight";

interface LandingSkyCanvasProps {
  skyMode: SkyMode;
  warped: boolean;
  storyStage: number;
}

interface FloatingItem {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  speed: number;
  kind: "page" | "spark";
}

export const LandingSkyCanvas: React.FC<LandingSkyCanvasProps> = ({
  skyMode,
  warped,
  storyStage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(skyMode);
  const warpRef = useRef(warped);
  const stageRef = useRef(storyStage);

  modeRef.current = skyMode;
  warpRef.current = warped;
  stageRef.current = storyStage;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let mouseX = 0;
    let mouseY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let warpAmount = 0;

    const items: FloatingItem[] = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.25 + Math.random() * 0.85,
      w: i % 3 === 0 ? 22 + Math.random() * 14 : 4 + Math.random() * 4,
      h: i % 3 === 0 ? 28 + Math.random() * 16 : 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.008,
      speed: 0.00018 + Math.random() * 0.00035,
      kind: i % 3 === 0 ? "page" : "spark",
    }));

    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: i / 6,
      y: 0.22 + (i % 3) * 0.2,
      r: 180 + (i % 4) * 75,
      speed: 0.00004 + (i % 3) * 0.00002,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      mouseX = (e.clientX / Math.max(width, 1) - 0.5) * 2;
      mouseY = (e.clientY / Math.max(height, 1) - 0.5) * 2;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const render = () => {
      smoothX += (mouseX - smoothX) * 0.04;
      smoothY += (mouseY - smoothY) * 0.04;
      const targetWarp = warpRef.current ? 1 : 0;
      warpAmount += (targetWarp - warpAmount) * 0.06;

      const isDay = modeRef.current === "daylight";
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      if (isDay) {
        grad.addColorStop(0, "#15489c");
        grad.addColorStop(0.55, "#2563eb");
        grad.addColorStop(1, "#7dd3fc");
      } else {
        grad.addColorStop(0, "#09132b");
        grad.addColorStop(0.45, "#1a4fa3");
        grad.addColorStop(0.82, "#2f6bc4");
        grad.addColorStop(1, "#e59f5c");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Horizon glow
      const glowY = height * (0.82 - stageRef.current * 0.05);
      const rad = ctx.createRadialGradient(
        width * 0.5 + smoothX * 40,
        glowY,
        20,
        width * 0.5,
        glowY,
        width * 0.65
      );
      rad.addColorStop(0, isDay ? "rgba(255, 253, 247, 0.38)" : "rgba(245, 158, 11, 0.34)");
      rad.addColorStop(0.5, isDay ? "rgba(191, 219, 254, 0.14)" : "rgba(56, 189, 248, 0.12)");
      rad.addColorStop(1, "rgba(12, 23, 51, 0)");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);

      // Soft volumetric clouds
      for (const c of clouds) {
        c.x = (c.x + c.speed * (1 + warpAmount * 2)) % 1.3;
        const cx = (c.x - 0.15) * width + smoothX * 18;
        const cy = c.y * height + smoothY * 12;
        const cg = ctx.createRadialGradient(cx, cy, c.r * 0.1, cx, cy, c.r);
        cg.addColorStop(0, isDay ? "rgba(255,253,247,0.22)" : "rgba(255,237,213,0.14)");
        cg.addColorStop(1, "rgba(255,253,247,0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, c.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating book pages & light glyphs
      for (const item of items) {
        item.y -= item.speed * (1 + warpAmount * 3.5);
        item.rot += item.vRot;
        if (item.y < -0.08) {
          item.y = 1.08;
          item.x = Math.random();
        }
        const px = item.x * width + smoothX * 36 * item.z;
        const py = item.y * height + smoothY * 24 * item.z;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(item.rot);
        if (item.kind === "page") {
          ctx.fillStyle = isDay ? "rgba(255,253,247,0.28)" : "rgba(255,253,247,0.2)";
          ctx.strokeStyle = isDay ? "rgba(255,253,247,0.5)" : "rgba(253,230,138,0.45)";
          ctx.lineWidth = 1;
          ctx.fillRect(-item.w / 2, -item.h / 2, item.w, item.h);
          ctx.strokeRect(-item.w / 2, -item.h / 2, item.w, item.h);
        } else {
          ctx.fillStyle = isDay ? "rgba(255,253,247,0.55)" : "rgba(253,230,138,0.65)";
          ctx.beginPath();
          ctx.arc(0, 0, item.w * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 block h-full w-full pointer-events-none"
    />
  );
};
