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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuthStore } from "../../../../stores/authStore";
import { VivaCompletedView, VivaQuestionView } from "./components/VivaQuestionView";
import { VivaViolationsModal } from "./components/VivaViolationBanner";
import { VivaBriefingModal, VivaErrorState, VivaLoadingState } from "./components/VivaWaitingState";
import { useVivaSession } from "./hooks/useVivaSession";

export const VivaSandboxPage: React.FC = () => {
  const { submissionId } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.me);
  const s = useVivaSession(submissionId);

  if (s.loading || s.preparingSession) {
    return <VivaLoadingState preparingSession={s.preparingSession} />;
  }

  if (s.sessionError && !s.currentQuestion) {
    return (
      <VivaErrorState
        message={s.sessionError}
        isHumanReview={s.sessionData?.status === "HUMAN_REVIEW"}
        onBack={() => navigate(-1)}
        onRetry={() => void s.initSession()}
      />
    );
  }

  if (s.showBriefingModal && !s.isCompleted) {
    return (
      <VivaBriefingModal
        open={s.showBriefingModal}
        onBack={() => navigate(-1)}
        onAccept={() => {
          s.setShowBriefingModal(false);
          s.setBriefingAccepted(true);
          s.setQuestionStartTime(Date.now());
        }}
      />
    );
  }

  if (s.isCompleted) {
    return (
      <VivaCompletedView
        fullName={me?.full_name}
        sessionData={s.sessionData}
        violationCount={s.violationLogs.length}
        onBack={() => navigate(-1)}
      />
    );
  }

  const currentIdx = s.currentQuestion?.question_index || 1;
  const totalQuestions = s.sessionData?.total_questions || 3;
  const totalDurationMinutes = Math.round((s.sessionData?.total_duration_seconds || totalQuestions * 300) / 60);
  const progressPercent = Math.round((currentIdx / totalQuestions) * 100);

  return (
    <>
      <VivaQuestionView
        meName={me?.full_name}
        meCode={me?.user_code}
        currentQuestion={s.currentQuestion}
        currentIdx={currentIdx}
        totalQuestions={totalQuestions}
        totalDurationMinutes={totalDurationMinutes}
        progressPercent={progressPercent}
        remainingSeconds={s.remainingSeconds}
        formattedTime={s.formattedTime}
        violationLogs={s.violationLogs}
        windowBlurWarning={s.windowBlurWarning}
        lastBlurTimestamp={s.lastBlurTimestamp}
        answerText={s.answerText}
        wordCount={s.wordCount}
        shakeInput={s.shakeInput}
        submitting={s.submitting}
        textareaRef={s.textareaRef}
        onOpenViolations={() => s.setShowViolationsModal(true)}
        onDismissBlurWarning={() => s.setWindowBlurWarning(false)}
        onAnswerChange={s.setAnswerText}
        onPaste={s.triggerPasteBlock}
        onKeyDown={s.handleKeyDown}
        onSubmit={() => void s.handleSubmitAnswer()}
      />
      <VivaViolationsModal
        open={s.showViolationsModal}
        logs={s.violationLogs}
        onClose={() => s.setShowViolationsModal(false)}
      />
    </>
  );
};
