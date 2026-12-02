/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { examinationAttemptService } from "./examination/attemptService";
import { examinationQuestionService } from "./examination/questionService";
import { examinationQuizService } from "./examination/quizService";
import { examinationRegradeService } from "./examination/regradeService";

export const examinationService = {
  ...examinationQuestionService,
  ...examinationQuizService,
  ...examinationAttemptService,
  ...examinationRegradeService,
};
