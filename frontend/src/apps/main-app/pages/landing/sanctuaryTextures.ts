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

import * as THREE from "three";

export function createCumulusCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 512);

  const puffs = [
    { x: 256, y: 215, r: 112 },
    { x: 178, y: 248, r: 90 },
    { x: 336, y: 246, r: 92 },
    { x: 120, y: 292, r: 72 },
    { x: 394, y: 290, r: 74 },
    { x: 216, y: 292, r: 88 },
    { x: 298, y: 292, r: 88 },
    { x: 256, y: 160, r: 74 },
  ];

  for (const p of puffs) {
    const grad = ctx.createRadialGradient(p.x - p.r * 0.15, p.y - p.r * 0.25, p.r * 0.1, p.x, p.y, p.r);
    grad.addColorStop(0.0, "rgba(255, 255, 252, 1)");
    grad.addColorStop(0.6, "rgba(250, 253, 255, 0.95)");
    grad.addColorStop(0.88, "rgba(232, 246, 255, 0.45)");
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = "source-atop";
  const shadowGrad = ctx.createLinearGradient(0, 150, 0, 380);
  shadowGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
  shadowGrad.addColorStop(0.55, "rgba(190, 225, 255, 0.35)");
  shadowGrad.addColorStop(1.0, "rgba(96, 165, 232, 0.65)");
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.globalCompositeOperation = "destination-in";
  const baseMask = ctx.createLinearGradient(0, 80, 0, 380);
  baseMask.addColorStop(0.0, "rgba(0,0,0,1)");
  baseMask.addColorStop(0.78, "rgba(0,0,0,1)");
  baseMask.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = baseMask;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBookTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, 512, 512);

  const spineShade = ctx.createLinearGradient(0, 0, 65, 0);
  spineShade.addColorStop(0, "rgba(12, 23, 51, 0.16)");
  spineShade.addColorStop(1, "rgba(12, 23, 51, 0.0)");
  ctx.fillStyle = spineShade;
  ctx.fillRect(0, 0, 65, 512);

  ctx.strokeStyle = "rgba(29, 78, 216, 0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(54, 24);
  ctx.lineTo(54, 488);
  ctx.stroke();

  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(76, 42, 165, 10);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(76, 60, 95, 5);

  ctx.fillStyle = "rgba(12, 23, 51, 0.6)";
  for (let y = 92; y < 250; y += 22) {
    const lineLen = 280 + Math.sin(y * 0.25) * 95;
    ctx.fillRect(76, y, lineLen, 5);
  }

  ctx.strokeStyle = "rgba(12, 23, 51, 0.5)";
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 276, 356, 132);

  ctx.strokeStyle = "#1d4ed8";
  ctx.beginPath();
  ctx.arc(175, 342, 38, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#d97706";
  ctx.beginPath();
  ctx.moveTo(255, 378);
  ctx.lineTo(315, 298);
  ctx.lineTo(375, 378);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = "rgba(12, 23, 51, 0.55)";
  ctx.fillRect(76, 434, 320, 5);
  ctx.fillRect(76, 456, 240, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createGlyphAtlasTexture() {
  const glyphs = [
    "A", "D", "L", "S", "Ă", "Ê", "Ơ", "Ư",
    "∑", "∫", "λ", "π", "∞", "Δ", "Ω", "{}",
    "f(x)", "∇", "∈", "∀", "∃", "⊕", "√", "≈",
  ];
  const cols = 6;
  const rows = 4;
  const cell = 256;
  const canvas = document.createElement("canvas");
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  glyphs.forEach((ch, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = col * cell + cell * 0.5;
    const cy = row * cell + cell * 0.54;
    ctx.font = ch.length > 1 ? '600 84px "JetBrains Mono", sans-serif' : '600 128px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(12, 23, 51, 0.2)";
    ctx.strokeText(ch, cx, cy);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(ch, cx, cy);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return { tex, cols, rows };
}

export function createFlyingPageTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(-0.12);
  ctx.fillStyle = "#fffdf7";
  ctx.strokeStyle = "rgba(12, 23, 51, 0.25)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-72, -94, 144, 188, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(-52, -70, 68, 8);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(-52, -54, 42, 5);
  ctx.fillStyle = "rgba(12, 23, 51, 0.45)";
  for (let y = -34; y <= 66; y += 18) {
    const w = 84 + ((y * 13) % 24);
    ctx.fillRect(-52, y, w, 4.5);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
