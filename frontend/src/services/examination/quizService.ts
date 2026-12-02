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

import { httpRequest } from "../httpClient";
import type {
  PasscodeRegenerateResponse,
  PublishGradesResponse,
  QuizAnalyticsResponse,
  QuizCreate,
  QuizDetailResponse,
  QuizSettingsUpdate,
  QuizSummaryResponse,
} from "../../types/examination";

export const examinationQuizService = {
  listQuizzes(courseId: string): Promise<QuizSummaryResponse[]> {
    return httpRequest<QuizSummaryResponse[]>(
      `/examinations/courses/${courseId}/quizzes`
    );
  },

  createQuiz(courseId: string, payload: QuizCreate): Promise<QuizDetailResponse> {
    return httpRequest<QuizDetailResponse>(
      `/examinations/courses/${courseId}/quizzes`,
      { method: "POST", body: payload }
    );
  },

  getQuizDetail(quizId: string): Promise<QuizDetailResponse> {
    return httpRequest<QuizDetailResponse>(`/examinations/quizzes/${quizId}`);
  },

  updateQuizSettings(
    quizId: string,
    payload: QuizSettingsUpdate
  ): Promise<QuizDetailResponse> {
    return httpRequest<QuizDetailResponse>(
      `/examinations/quizzes/${quizId}/settings`,
      { method: "PUT", body: payload }
    );
  },

  publishQuiz(quizId: string): Promise<QuizDetailResponse> {
    return httpRequest<QuizDetailResponse>(
      `/examinations/quizzes/${quizId}/publish`,
      { method: "POST" }
    );
  },

  regeneratePasscode(quizId: string): Promise<PasscodeRegenerateResponse> {
    return httpRequest<PasscodeRegenerateResponse>(
      `/examinations/quizzes/${quizId}/passcode/regenerate`,
      { method: "POST" }
    );
  },

  publishGrades(quizId: string): Promise<PublishGradesResponse> {
    return httpRequest<PublishGradesResponse>(
      `/examinations/quizzes/${quizId}/publish-grades`,
      { method: "POST" }
    );
  },

  getQuizAnalytics(quizId: string): Promise<QuizAnalyticsResponse> {
    return httpRequest<QuizAnalyticsResponse>(
      `/examinations/quizzes/${quizId}/analytics`
    );
  },
};
