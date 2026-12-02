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

import { useEffect, useState } from "react";
import { examinationService } from "../../../../../services/examinationService";
import { ApiError } from "../../../../../services/httpClient";
import type { ActiveSessionResponse, QuizDetailResponse } from "../../../../../types/examination";

export function useExamGateLoader(quizId: string) {
  const [quizInfo, setQuizInfo] = useState<QuizDetailResponse | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [loadingGate, setLoadingGate] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    if (!quizId) return;
    let mounted = true;
    setLoadingGate(true);
    Promise.all([
      examinationService.getQuizDetail(quizId),
      examinationService.getActiveSession(quizId).catch(() => null),
    ])
      .then(([detail, session]) => {
        if (!mounted) return;
        setQuizInfo(detail);
        setActiveSession(session);
      })
      .catch((err) => {
        if (!mounted) return;
        setGateError(err instanceof ApiError ? err.message : "Không thể tải thông tin phòng thi.");
      })
      .finally(() => {
        if (mounted) setLoadingGate(false);
      });
    return () => { mounted = false; };
  }, [quizId]);

  return { quizInfo, activeSession, loadingGate, gateError, setGateError };
}
