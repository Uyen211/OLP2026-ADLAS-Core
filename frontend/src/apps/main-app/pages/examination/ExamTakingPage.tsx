/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { useParams } from "react-router-dom";
import { ExamHeaderBar } from "./components/ExamHeaderBar";
import { ExamPrecheckGate } from "./components/ExamPrecheckGate";
import { ExamQuestionStage } from "./components/ExamQuestionStage";
import { useExamSession } from "./hooks/useExamSession";

export const ExamTakingPage: React.FC = () => {
  const { courseId = "", quizId = "" } = useParams<{ courseId: string; quizId: string }>();
  const session = useExamSession(courseId, quizId);

  if (!session.attempt) {
    return <ExamPrecheckGate courseId={courseId} session={session} />;
  }

  return (
    <div className="min-h-screen bg-mm-bg">
      <ExamHeaderBar session={session} />
      <ExamQuestionStage session={session} />
    </div>
  );
};
