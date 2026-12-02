// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

export function toSafeNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatFixedScore(value: unknown, digits = 1, fallback = "—"): string {
  const num = toSafeNumber(value);
  return num === null ? fallback : num.toFixed(digits);
}
