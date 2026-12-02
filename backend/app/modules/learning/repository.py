# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Composite LearningRepository facade combining module and checkpoint repositories."""

from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.learning.repositories.checkpoint_repo import CheckpointRepoMixin
from app.modules.learning.repositories.module_repo import ModuleRepoMixin


class LearningRepository(ModuleRepoMixin, CheckpointRepoMixin):
    """Encapsulates async SQL queries for the learning schema."""

    def __init__(self, db: AsyncSession):
        self.db = db
