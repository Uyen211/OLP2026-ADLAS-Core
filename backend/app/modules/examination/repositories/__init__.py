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

from app.modules.examination.repositories.attempt_repo import AttemptRepositoryMixin
from app.modules.examination.repositories.question_repo import QuestionRepositoryMixin
from app.modules.examination.repositories.quiz_repo import QuizRepositoryMixin
from app.modules.examination.repositories.regrade_repo import RegradeRepositoryMixin

__all__ = ["AttemptRepositoryMixin", "QuestionRepositoryMixin", "QuizRepositoryMixin", "RegradeRepositoryMixin"]
