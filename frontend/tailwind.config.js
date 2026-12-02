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

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        adlas: {
          primary: "var(--color-primary)",
          "primary-hover": "var(--color-primary-hover)",
          "sky-ice": "var(--color-sky-ice)",
          "sky-cerulean": "var(--color-sky-cerulean)",
          "sky-deep": "var(--color-sky-deep)",
          amber: "var(--color-amber-vivid)",
          "amber-hover": "var(--color-amber-hover)",
          gold: "var(--color-gold-sun)",
          "accent-ink": "var(--color-accent-ink)",
          "gold-ink": "var(--color-gold-ink)",
          surface: "var(--surface-base)",
          tint: "var(--surface-tint)",
          subtle: "var(--surface-subtle)",
          ink: "var(--text-primary)",
          muted: "var(--text-muted)",
          correct: "var(--color-correct)",
          "correct-bg": "var(--color-correct-bg)",
          incorrect: "var(--color-incorrect)",
          "incorrect-bg": "var(--color-incorrect-bg)",
          warning: "var(--color-warning)",
          "warning-bg": "var(--color-warning-bg)",
          info: "var(--color-info)",
          "info-bg": "var(--color-info-bg)",
        },
        edu: {
          surface: "var(--edu-surface, #ffffff)",
          "surface-tint": "var(--edu-surface-tint, #fffdf5)",
          "surface-subtle": "var(--edu-surface-subtle, #fdfbf7)",
          "surface-container": "var(--edu-surface-container, #ffffff)",
          "amber-deep": "#a15809",
          "amber-honey": "#dda547",
          "teal-sea": "#539189",
          "sky-blue": "#72bdc0",
          "butter-soft": "#fdefb1",
          primary: "#0f2236",
          "on-primary": "#ffffff",
          muted: "#4a5f75",
          border: "rgba(83, 145, 137, 0.18)",
          "border-soft": "rgba(15, 34, 54, 0.08)",
        },
        vacance: {
          ocean: "#017b9b",
          mojito: "#00c0ba",
          pink: "#fd8ba8",
          honey: "#fdbd6c",
          sand: "#dec9b8",
        },
        brand: {
          deep: "#17437d",
          primary: "#1456f0",
          sky: "#3daeff",
          light: "#bfdbfe",
          pink: "#ea5ec1",
        },
        surface: {
          base: "#ffffff",
          muted: "#f8fafc",
          subtle: "#f1f5f9",
          dark: "#181e25",
        },
        content: {
          primary: "#1e293b",
          secondary: "#475569",
          muted: "#94a3b8",
        },
        mm: {
          bg: "#ffffff",
          surface: "#ffffff",
          "surface-alt": "#f8fafc",
          "btn-secondary": "#f0f0f0",
          divider: "#f2f3f5",
          border: "#e5e7eb",
          "success-bg": "#e8ffea",
          success: "#15803d",
          dark: "#181e25",
          brand: "#1456f0",
          "brand-light": "#bfdbfe",
          "blue-primary": "#1456f0",
          "blue-sky": "#3daeff",
          "blue-light": "#bfdbfe",
          "blue-400": "#60a5fa",
          "blue-500": "#3b82f6",
          "blue-hover": "#2563eb",
          "blue-active": "#1d4ed8",
          "blue-deep": "#17437d",
          text: "#222222",
          heading: "#18181b",
          "text-secondary": "#45515e",
          "text-muted": "#8e8e93",
          "text-helper": "#5f5f5f",
          danger: "#d92d20",
          "danger-bg": "#fef2f2",
          error: "#d92d20",
          "error-bg": "#fef2f2",
          "warning-bg": "#fff7e6",
          warning: "#b54708",
        },
      },
      fontFamily: {
        "mm-ui": ['"DM Sans"', "sans-serif"],
        "mm-display": ['"Outfit"', "sans-serif"],
        "mm-mid": ['"Poppins"', "sans-serif"],
        "mm-data": ['"Roboto"', "sans-serif"],
        "mm-mono": ['"JetBrains Mono"', "monospace"],
      },
      borderRadius: {
        pill: "9999px",
        mm: "8px",
        "mm-lg": "12px",
        "mm-tag": "4px",
        "mm-btn": "8px",
        "mm-panel": "13px",
        "mm-card": "20px",
        "mm-card-lg": "24px",
      },
      boxShadow: {
        brand: "0 4px 14px 0 rgba(20, 86, 240, 0.15)",
        card: "0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)",
        "mm-standard": "0 4px 6px rgba(0, 0, 0, 0.08)",
        "mm-ambient": "0 0 22.576px rgba(0, 0, 0, 0.08)",
        "mm-brand": "0 0 15px rgba(44, 30, 116, 0.16)",
        "mm-elevated": "0 12px 16px -4px rgba(36, 36, 36, 0.08)",
      },
    },
  },
  plugins: [],
};
