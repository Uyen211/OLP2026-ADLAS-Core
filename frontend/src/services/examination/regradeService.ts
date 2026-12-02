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
  ManualScoreAdjustmentRequest,
  ManualScoreAdjustmentResponse,
  RegradeCreateRequest,
  RegradeReviewRequest,
  RegradeReviewResponse,
  RegradeSummaryResponse,
} from "../../types/examination";

export const examinationRegradeService = {
  createRegradeRequest(
    submissionId: string,
    payload: RegradeCreateRequest
  ): Promise<RegradeSummaryResponse> {
    return httpRequest<RegradeSummaryResponse>(
      `/examinations/attempts/${submissionId}/regrades`,
      { method: "POST", body: payload }
    );
  },

  listQuizRegrades(
    quizId: string,
    status?: string
  ): Promise<RegradeSummaryResponse[]> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return httpRequest<RegradeSummaryResponse[]>(
      `/examinations/quizzes/${quizId}/regrades${qs}`
    );
  },

  reviewRegradeRequest(
    regradeId: string,
    payload: RegradeReviewRequest
  ): Promise<RegradeReviewResponse> {
    return httpRequest<RegradeReviewResponse>(
      `/examinations/regrades/${regradeId}/review`,
      { method: "POST", body: payload }
    );
  },

  manuallyAdjustScore(
    submissionId: string,
    payload: ManualScoreAdjustmentRequest
  ): Promise<ManualScoreAdjustmentResponse> {
    return httpRequest<ManualScoreAdjustmentResponse>(
      `/examinations/attempts/${submissionId}/manual-score-adjustments`,
      { method: "POST", body: payload }
    );
  },
};
