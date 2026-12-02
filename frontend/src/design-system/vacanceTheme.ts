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

/**
 * Design System Theme: "きらめきのバカンス" (Shimmering Vacation / Waves & Sorbet)
 * Integrating Astryx Design tokens and StyleX zero-runtime conventions.
 */

export const vacancePalette = {
  // 5 Signature Palette Colors
  oceanDeep: '#017b9b',   // Primary Brand Color (Depth, Structure, Headings)
  blueMojito: '#00c0ba',  // Secondary Accent (Cyan, Active, Interactive)
  bubblePink: '#fd8ba8',  // Vibrant Pop (Notification, Badge, Hot)
  sunHoney: '#fdbd6c',    // Warm Energy (Amber, Sun, Rating, Warning)
  warmSand: '#dec9b8',    // Neutral Surface (Soft border, warm card tint)

  // Surface Tints
  canvasWhite: '#ffffff',
  surfaceFrosted: 'rgba(255, 255, 255, 0.82)',
  surfaceSandMuted: 'rgba(222, 201, 184, 0.15)',
  surfaceOceanMuted: 'rgba(1, 123, 155, 0.08)',
  darkFooter: '#10222b',

  // Gradients
  gradientOceanWave: 'linear-gradient(135deg, #017b9b 0%, #00c0ba 100%)',
  gradientMojitoSunrise: 'linear-gradient(135deg, #00c0ba 0%, #fdbd6c 100%)',
  gradientPinkSunset: 'linear-gradient(135deg, #dec9b8 0%, #fd8ba8 100%)',

  // Shadows
  shadowOceanGlow: '0px 0px 20px rgba(1, 123, 155, 0.18)',
  shadowMojitoAmbient: '0px 4px 18px rgba(0, 192, 186, 0.14)',
  shadowPinkPop: '0px 0px 16px rgba(253, 139, 168, 0.25)',
  shadowElevated: '0px 14px 24px -4px rgba(1, 123, 155, 0.16)',
} as const;

export const vacanceTokens = {
  colors: vacancePalette,
  radii: {
    pill: '9999px',
    card: '22px',
    element: '10px',
    tag: '6px',
  },
  typography: {
    fontDisplay: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    fontUi: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    fontMid: "'Poppins', sans-serif",
    fontMono: "'Roboto', 'JetBrains Mono', monospace",
  },
  glassmorphism: {
    backdropFilter: 'blur(14px)',
    border: '1px solid rgba(222, 201, 184, 0.45)',
    background: 'rgba(255, 255, 255, 0.82)',
  },
} as const;

export default vacanceTokens;
