# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Async SQLAlchemy repository facade combining Examination domain mixins."""

from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.examination.repositories import (
    AttemptRepositoryMixin, QuestionRepositoryMixin, QuizRepositoryMixin, RegradeRepositoryMixin,
)

class ExaminationRepository(QuestionRepositoryMixin, QuizRepositoryMixin, AttemptRepositoryMixin, RegradeRepositoryMixin):
    def __init__(self, db: AsyncSession):
        self.db = db
