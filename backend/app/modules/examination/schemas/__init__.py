# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Pydantic v2 request and response schemas for Examination Context."""

from app.modules.examination.schemas.question_bank import (
    DrawRuleSchema, ExtractedQuestionDraft, ExtractionBatchSaveRequest, ExtractionPreviewResponse,
    QuestionBankCreate, QuestionBankResponse, QuestionCreate, QuestionDeleteResponse,
    QuestionFolderCreate, QuestionFolderResponse, QuestionOptionSchema, QuestionResponse, QuestionUpdate,
    _validate_question_options,
)
from app.modules.examination.schemas.quiz import (
    PasscodeRegenerateResponse, PublishGradesResponse, QuizAnalyticsResponse, QuizCreate,
    QuizDetailResponse, QuizMatrixRuleSchema, QuizQuestionSnapshotResponse, QuizQuestionStatItem,
    QuizScoreBucket, QuizSettingsUpdate, QuizSummaryResponse,
)
from app.modules.examination.schemas.attempt import (
    ActiveSessionResponse, AttemptActivityEventResponse, AttemptQuestionResponse, AttemptResultResponse,
    AttemptStartRequest, AttemptStartResponse, AutosaveRequest, AutosaveResponse,
    ForceStopAttemptRequest, ForceStopAttemptResponse, RegradeSummaryResponse, ResultQuestionAnalysis,
    SubmitAttemptRequest, SubmitAttemptResponse,
)
from app.modules.examination.schemas.regrade import (
    AttemptReviewSummaryResponse, ExamMonitorStudentResponse, FinalizeReviewRequest,
    ManualScoreAdjustmentRequest, ManualScoreAdjustmentResponse, QuestionFolderStatsItem,
    QuestionFolderStatsResponse, RegradeCreateRequest, RegradeReviewRequest, RegradeReviewResponse,
    ViolationRecordRequest, ViolationRecordResponse,
)

