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

interface LandingSkyCanvasProps {
  warped: boolean;
  storyStage: number;
}

interface FloatingPage {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  speed: number;
}

export const LandingSkyCanvas: React.FC<LandingSkyCanvasProps> = ({ warped, storyStage }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const warpRef = useRef(warped);
  const stageRef = useRef(storyStage);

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

    const pages: FloatingPage[] = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.3 + Math.random() * 0.85,
      w: 20 + Math.random() * 18,
      h: 26 + Math.random() * 20,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.007,
      speed: 0.00018 + Math.random() * 0.00032,
    }));

    const clouds = Array.from({ length: 9 }, (_, i) => ({
      x: i / 8,
      y: 0.25 + (i % 3) * 0.22,
      r: 200 + (i % 4) * 90,
      speed: 0.00003 + (i % 3) * 0.00002,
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
      warpAmount += ((warpRef.current ? 1 : 0) - warpAmount) * 0.06;

      // Exact Shinkai Makoto sky palette from adlas-landing2.html
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#0847b8");
      grad.addColorStop(0.28, "#1372dc");
      grad.addColorStop(0.58, "#42a5ee");
      grad.addColorStop(0.84, "#a6ddfa");
      grad.addColorStop(1, "#e6f8ff");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Sun disc + sunlit halo
      const sunX = width * 0.72 + smoothX * 28;
      const sunY = height * (0.28 + stageRef.current * 0.02) + smoothY * 18;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, width * 0.42);
      sunGlow.addColorStop(0, "rgba(255, 253, 240, 0.95)");
      sunGlow.addColorStop(0.14, "rgba(255, 248, 214, 0.45)");
      sunGlow.addColorStop(0.45, "rgba(166, 221, 250, 0.18)");
      sunGlow.addColorStop(1, "rgba(66, 165, 238, 0)");
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, width, height);

      // Volumetric cumulus clouds
      for (const c of clouds) {
        c.x = (c.x + c.speed * (1 + warpAmount * 2)) % 1.3;
        const cx = (c.x - 0.15) * width + smoothX * 20;
        const cy = c.y * height + smoothY * 12;
        const cg = ctx.createRadialGradient(cx, cy, c.r * 0.12, cx, cy, c.r);
        cg.addColorStop(0, "rgba(255, 255, 255, 0.34)");
        cg.addColorStop(0.55, "rgba(230, 248, 255, 0.16)");
        cg.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, c.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating open-book pages in sunlight
      for (const p of pages) {
        p.y -= p.speed * (1 + warpAmount * 3.5);
        p.rot += p.vRot;
        if (p.y < -0.08) {
          p.y = 1.08;
          p.x = Math.random();
        }
        const px = p.x * width + smoothX * 36 * p.z;
        const py = p.y * height + smoothY * 24 * p.z;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rot);
        ctx.fillStyle = "rgba(255, 253, 247, 0.45)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = 1.1;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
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
