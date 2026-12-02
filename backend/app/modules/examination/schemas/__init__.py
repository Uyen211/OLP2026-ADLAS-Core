# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    ADLAS Team (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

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
