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

import type { AttemptStartResponse, LocalExamDraft, StudentAnswersMap } from "../../../../../types/examination";
import { getDraftStorageKey } from "../examHelpers";

export function readLocalDraft(submissionId: string): LocalExamDraft | null {
  try {
    const raw = localStorage.getItem(getDraftStorageKey(submissionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalExamDraft>;
    if (
      parsed &&
      parsed.submission_id === submissionId &&
      typeof parsed.seq_num === "number" &&
      parsed.answers &&
      typeof parsed.answers === "object"
    ) {
      return {
        submission_id: parsed.submission_id,
        quiz_id: String(parsed.quiz_id ?? ""),
        seq_num: parsed.seq_num,
        answers: parsed.answers as StudentAnswersMap,
        flagged_questions: Array.isArray(parsed.flagged_questions)
          ? parsed.flagged_questions.filter((v): v is string => typeof v === "string")
          : [],
        updated_at: String(parsed.updated_at ?? new Date().toISOString()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(draft: LocalExamDraft): void {
  try {
    localStorage.setItem(getDraftStorageKey(draft.submission_id), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function hasAnswerValue(value: string | string[] | undefined): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return false;
}

export function mergeAttemptWithLocalDraft(started: AttemptStartResponse) {
  const localDraft = readLocalDraft(started.submission_id);
  let initialAnswers: StudentAnswersMap = started.student_answers ?? {};
  let initialFlagged: string[] = started.flagged_questions ?? [];
  let initialSeq = started.seq_num ?? 0;
  let shouldPushLocalToServer = false;

  if (localDraft && localDraft.seq_num > initialSeq) {
    initialAnswers = localDraft.answers;
    initialFlagged = localDraft.flagged_questions;
    initialSeq = localDraft.seq_num;
    shouldPushLocalToServer = true;
  } else {
    writeLocalDraft({
      submission_id: started.submission_id,
      quiz_id: started.quiz_id,
      seq_num: initialSeq,
      answers: initialAnswers,
      flagged_questions: initialFlagged,
      updated_at: new Date().toISOString(),
    });
  }
  return { initialAnswers, initialFlagged, initialSeq, shouldPushLocalToServer };
}
