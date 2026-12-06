// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { httpRequest } from "../httpClient";
import type {
  ActiveSessionResponse,
  AttemptResultResponse,
  AttemptReviewSummaryResponse,
  AttemptStartRequest,
  AttemptStartResponse,
  AutosaveRequest,
  AutosaveResponse,
  FinalizeReviewRequest,
  ForceStopAttemptResponse,
  SubmitAttemptRequest,
  SubmitAttemptResponse,
  ViolationRecordRequest,
  ViolationRecordResponse,
} from "../../types/examination";

export const examinationAttemptService = {
  startOrResumeAttempt(
    quizId: string,
    payload: AttemptStartRequest = {}
  ): Promise<AttemptStartResponse> {
    return httpRequest<AttemptStartResponse>(
      `/examinations/quizzes/${quizId}/attempts/start`,
      { method: "POST", body: payload }
    );
  },

  autosaveAttempt(
    submissionId: string,
    payload: AutosaveRequest
  ): Promise<AutosaveResponse> {
    return httpRequest<AutosaveResponse>(
      `/examinations/attempts/${submissionId}/autosave`,
      { method: "POST", body: payload }
    );
  },

  submitAttempt(
    submissionId: string,
    payload?: SubmitAttemptRequest
  ): Promise<SubmitAttemptResponse> {
    return httpRequest<SubmitAttemptResponse>(
      `/examinations/attempts/${submissionId}/submit`,
      { method: "POST", body: payload ?? {} }
    );
  },

  getActiveSession(quizId: string): Promise<ActiveSessionResponse> {
    return httpRequest<ActiveSessionResponse>(
      `/examinations/quizzes/${quizId}/active-session`
    );
  },

  getAttemptResult(submissionId: string): Promise<AttemptResultResponse> {
    return httpRequest<AttemptResultResponse>(
      `/examinations/attempts/${submissionId}/result`
    );
  },

  getMyLatestResult(quizId: string): Promise<AttemptResultResponse> {
    return httpRequest<AttemptResultResponse>(
      `/examinations/quizzes/${quizId}/my-latest-result`
    );
  },

  recordViolation(
    submissionId: string,
    payload: ViolationRecordRequest
  ): Promise<ViolationRecordResponse> {
    return httpRequest<ViolationRecordResponse>(
      `/examinations/attempts/${submissionId}/violations`,
      { method: "POST", body: payload }
    );
  },

  listQuizAttempts(quizId: string, flaggedOnly?: boolean): Promise<AttemptReviewSummaryResponse[]> {
    const qs = flaggedOnly ? "?flagged_only=true" : "";
    return httpRequest<AttemptReviewSummaryResponse[]>(
      `/examinations/quizzes/${quizId}/attempts${qs}`
    );
  },

  forceStopAttempt(submissionId: string, reason: string): Promise<ForceStopAttemptResponse> {
    return httpRequest<ForceStopAttemptResponse>(
      `/examinations/attempts/${submissionId}/force-stop`,
      { method: "POST", body: { reason } }
    );
  },

  finalizeAttemptReview(
    submissionId: string,
    payload: FinalizeReviewRequest
  ): Promise<AttemptReviewSummaryResponse> {
    return httpRequest<AttemptReviewSummaryResponse>(
      `/examinations/attempts/${submissionId}/finalize-review`,
      { method: "POST", body: payload }
    );
  },

  aiProposeEssays(submissionId: string): Promise<{
    submission_id: string;
    proposals: Record<string, { suggested_score: number | null; strengths: string; gaps: string; rationale: string }>;
  }> {
    return httpRequest(`/examinations/attempts/${submissionId}/ai-propose-essays`, { method: "POST" });
  },
};
