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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { examinationAttemptService } from "./attemptService";
import { examinationQuestionService } from "./questionService";
import { examinationQuizService } from "./quizService";
import { examinationRegradeService } from "./regradeService";

function mockJsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("examination services URL and HTTP method contracts", () => {
  const fetchSpy = vi.fn<[RequestInfo | URL, RequestInit?], Promise<Response>>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSpy);
    fetchSpy.mockImplementation(async () => mockJsonResponse([]));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("never double-prefixes /api/v1 and calls exact FastAPI routes", async () => {
    await examinationQuestionService.listQuestionBanks("c1");
    await examinationQuestionService.listQuestions("c1");
    await examinationQuestionService.listQuestionFolders("c1");
    await examinationQuestionService.getQuestionFolderStats("c1");
    await examinationQuizService.listQuizzes("c1");
    await examinationQuizService.regeneratePasscode("q1");
    await examinationAttemptService.startOrResumeAttempt("q1", {});
    await examinationAttemptService.recordViolation("sub1", {
      violation_type: "TAB_SWITCH",
      client_ts: "2026-12-01T10:00:00Z",
    });
    await examinationRegradeService.manuallyAdjustScore("sub1", {
      new_score: 8.5,
      reason: "Cong diem",
    });

    const calls = fetchSpy.mock.calls.map(([url, init]) => ({
      url: String(url),
      method: init?.method ?? "GET",
    }));

    for (const call of calls) {
      expect(call.url).not.toContain("/api/v1/api/v1");
      expect(call.url.startsWith("/api/v1/examinations/")).toBe(true);
    }

    expect(calls).toEqual([
      { url: "/api/v1/examinations/courses/c1/question-banks", method: "GET" },
      { url: "/api/v1/examinations/courses/c1/questions", method: "GET" },
      { url: "/api/v1/examinations/courses/c1/folders", method: "GET" },
      { url: "/api/v1/examinations/courses/c1/questions/folder-stats", method: "GET" },
      { url: "/api/v1/examinations/courses/c1/quizzes", method: "GET" },
      { url: "/api/v1/examinations/quizzes/q1/passcode/regenerate", method: "POST" },
      { url: "/api/v1/examinations/quizzes/q1/attempts/start", method: "POST" },
      { url: "/api/v1/examinations/attempts/sub1/violations", method: "POST" },
      { url: "/api/v1/examinations/attempts/sub1/manual-score-adjustments", method: "POST" },
    ]);
  });
});
