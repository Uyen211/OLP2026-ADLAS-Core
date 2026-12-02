// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

export type RadarAxisItem = {
  key: string;
  label: string;
  score: number | null;
  evidence_count: number;
  suggested_material_path: string | null;
};

export type RadarSummary = {
  axes: RadarAxisItem[];
};

export function RadarSvgChart({ axes }: { axes: RadarAxisItem[] }) {
  const cx = 140;
  const cy = 120;
  const radius = 80;
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  const allComplete = axes.length === 4 && axes.every((a) => a.score !== null);

  const pointAt = (idx: number, pct: number) => {
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return [cx + r * Math.cos(angles[idx]), cy + r * Math.sin(angles[idx])];
  };

  const polygonPoints = allComplete
    ? axes.map((a, i) => pointAt(i, a.score ?? 0).join(",")).join(" ")
    : "";

  return (
    <svg
      viewBox="0 0 280 240"
      className="mx-auto w-full max-w-[280px]"
      role="img"
      aria-label="Biểu đồ Radar 4 trục năng lực"
    >
      {[25, 50, 75, 100].map((level) => {
        const ring = angles.map((_, i) => pointAt(i, level).join(",")).join(" ");
        return (
          <polygon
            key={level}
            points={ring}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1"
          />
        );
      })}
      {angles.map((_, i) => {
        const [x2, y2] = pointAt(i, 100);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={x2}
            y2={y2}
            stroke="#cbd5e1"
            strokeWidth="1"
          />
        );
      })}
      {allComplete && (
        <polygon
          points={polygonPoints}
          fill="rgba(37, 99, 235, 0.22)"
          stroke="#2563eb"
          strokeWidth="2"
        />
      )}
      {axes.slice(0, 4).map((axis, i) => {
        if (axis.score === null) return null;
        const [x, y] = pointAt(i, axis.score);
        return (
          <circle
            key={axis.key}
            cx={x}
            cy={y}
            r="4.5"
            fill="#1d4ed8"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        );
      })}
      {axes.slice(0, 4).map((axis, i) => {
        const [lx, ly] = pointAt(i, 118);
        const anchor = i === 1 ? "start" : i === 3 ? "end" : "middle";
        return (
          <text
            key={axis.key}
            x={lx}
            y={ly}
            textAnchor={anchor}
            className="fill-slate-700 text-[10px] font-semibold"
          >
            {axis.label}
          </text>
        );
      })}
    </svg>
  );
}
