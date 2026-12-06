# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core
#
# SPDX-License-Identifier: MIT
# @version   1.0.1
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/TLU_TNU
# This software is open-source under the MIT License for unrestricted educational reuse.

from app.modules.examination.repositories.attempt_repo import AttemptRepositoryMixin
from app.modules.examination.repositories.question_repo import QuestionRepositoryMixin
from app.modules.examination.repositories.quiz_repo import QuizRepositoryMixin
from app.modules.examination.repositories.regrade_repo import RegradeRepositoryMixin

__all__ = ["AttemptRepositoryMixin", "QuestionRepositoryMixin", "QuizRepositoryMixin", "RegradeRepositoryMixin"]
