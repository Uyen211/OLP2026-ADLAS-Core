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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { expect, type Page, type Response } from "@playwright/test";

export interface AllowedHttpRule {
  urlIncludes: string;
  statuses: number[];
}

export interface StrictGuardController {
  allowTemporarily: (rule: AllowedHttpRule, fn: () => Promise<void>) => Promise<void>;
  assertClean: () => void;
}

export function attachStrictGuards(page: Page): StrictGuardController {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const httpErrors: string[] = [];
  const doublePrefixUrls: string[] = [];
  const temporaryRules: AllowedHttpRule[] = [];

  const isAllowedHttpError = (res: Response): boolean => {
    const url = res.url();
    const status = res.status();
    return temporaryRules.some(
      (rule) => url.includes(rule.urlIncludes) && rule.statuses.includes(status)
    );
  };

  page.on("pageerror", (err) => {
    pageErrors.push(`${err.name}: ${err.message}`);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (text.includes("Failed to load resource")) {
        return;
      }
      consoleErrors.push(text);
    }
  });

  page.on("response", (res) => {
    const url = res.url();
    if (url.includes("/api/v1/api/v1")) {
      doublePrefixUrls.push(`${res.status()} ${url}`);
    }
    if (res.status() >= 400 && !isAllowedHttpError(res)) {
      httpErrors.push(`${res.status()} ${res.request().method()} ${url}`);
    }
  });

  return {
    async allowTemporarily(rule: AllowedHttpRule, fn: () => Promise<void>) {
      temporaryRules.push(rule);
      try {
        await fn();
      } finally {
        const idx = temporaryRules.indexOf(rule);
        if (idx >= 0) temporaryRules.splice(idx, 1);
      }
    },
    assertClean() {
      expect(doublePrefixUrls, "Double /api/v1 prefix detected").toEqual([]);
      expect(pageErrors, "Uncaught runtime pageerror detected").toEqual([]);
      expect(consoleErrors, "Console errors detected").toEqual([]);
      expect(httpErrors, "Unexpected HTTP >= 400 responses detected").toEqual([]);
    },
  };
}
