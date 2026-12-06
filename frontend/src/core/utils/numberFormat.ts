// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

export function toSafeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatFixedScore(value: unknown, digits = 1, fallback = "—"): string {
  const num = toSafeNumber(value);
  return num === null ? fallback : num.toFixed(digits);
}
