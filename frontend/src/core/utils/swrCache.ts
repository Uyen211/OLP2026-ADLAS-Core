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

const swrRegistry = new Set<Map<string, unknown>>();

/** Create a module-level SWR Map cache registered for automatic session cleanup. */
export function createSwrCache<T>(): Map<string, T> {
  const map = new Map<string, T>();
  swrRegistry.add(map as Map<string, unknown>);
  return map;
}

/** Clear all registered SWR caches (e.g., on logout or account switch). */
export function clearAllSwrCaches(): void {
  for (const map of swrRegistry) {
    map.clear();
  }
}
