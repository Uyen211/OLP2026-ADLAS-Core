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

from app.modules.examination.services.question_bank_service import QuestionBankServiceMixin
from app.modules.examination.services.quiz_attempt_service import QuizAttemptServiceMixin
from app.modules.examination.services.quiz_autosave_monitoring_service import QuizAutosaveMonitoringServiceMixin
from app.modules.examination.services.quiz_config_service import QuizConfigServiceMixin
from app.modules.examination.services.quiz_grading_sync_service import QuizGradingSyncServiceMixin
from app.modules.examination.services.quiz_regrade_service import QuizRegradeServiceMixin

__all__ = [
    "QuestionBankServiceMixin",
    "QuizAttemptServiceMixin",
    "QuizAutosaveMonitoringServiceMixin",
    "QuizConfigServiceMixin",
    "QuizGradingSyncServiceMixin",
    "QuizRegradeServiceMixin",
]
