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

"""Checkpoint and Socratic lock repository mixin for LearningRepository."""

from datetime import datetime, timezone
from typing import Dict, List, Optional
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.learning.models import (
    MaterialCheckpoint,
    SocraticExercise,
    SocraticSession,
    StudentCheckpointAttempt,
)


class CheckpointRepoMixin:
    """Encapsulates async SQL queries for checkpoints and required Socratic completion."""

    db: AsyncSession

    async def get_checkpoint(self, checkpoint_id: uuid.UUID) -> Optional[MaterialCheckpoint]:
        stmt = select(MaterialCheckpoint).where(MaterialCheckpoint.id == checkpoint_id)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_checkpoints(self, material_id: uuid.UUID) -> List[MaterialCheckpoint]:
        stmt = (
            select(MaterialCheckpoint)
            .where(MaterialCheckpoint.material_id == material_id)
            .order_by(
                MaterialCheckpoint.stop_time_seconds.asc().nulls_last(),
                MaterialCheckpoint.section_index.asc().nulls_last(),
            )
        )
        return list((await self.db.execute(stmt)).scalars().all())

    async def create_checkpoint(self, checkpoint: MaterialCheckpoint) -> MaterialCheckpoint:
        self.db.add(checkpoint)
        await self.db.flush()
        return checkpoint

    async def update_checkpoint(self, checkpoint: MaterialCheckpoint) -> MaterialCheckpoint:
        await self.db.flush()
        return checkpoint

    async def delete_checkpoint(self, checkpoint: MaterialCheckpoint) -> None:
        await self.db.delete(checkpoint)
        await self.db.flush()

    async def get_student_attempts_for_checkpoints(
        self, checkpoint_ids: List[uuid.UUID], user_id: uuid.UUID
    ) -> Dict[uuid.UUID, bool]:
        if not checkpoint_ids:
            return {}
        stmt = select(StudentCheckpointAttempt.checkpoint_id, StudentCheckpointAttempt.is_correct).where(
            StudentCheckpointAttempt.user_id == user_id,
            StudentCheckpointAttempt.checkpoint_id.in_(checkpoint_ids),
        )
        return {row[0]: row[1] for row in (await self.db.execute(stmt)).fetchall()}

    async def upsert_checkpoint_attempt(
        self,
        user_id: uuid.UUID,
        checkpoint_id: uuid.UUID,
        selected_option: str,
        is_correct: bool,
    ) -> StudentCheckpointAttempt:
        stmt = select(StudentCheckpointAttempt).where(
            StudentCheckpointAttempt.user_id == user_id,
            StudentCheckpointAttempt.checkpoint_id == checkpoint_id,
        )
        attempt = (await self.db.execute(stmt)).scalar_one_or_none()

        now = datetime.now(timezone.utc)
        if attempt:
            if attempt.passed_at is None:
                attempt.attempt_count += 1
                attempt.selected_option = selected_option
                attempt.updated_at = now
                if is_correct:
                    attempt.is_correct = True
                    attempt.passed_at = now
            else:
                attempt.updated_at = now
        else:
            attempt = StudentCheckpointAttempt(
                user_id=user_id,
                checkpoint_id=checkpoint_id,
                selected_option=selected_option,
                is_correct=is_correct,
                attempt_count=1,
                passed_at=now if is_correct else None,
                updated_at=now,
            )
            self.db.add(attempt)

        await self.db.flush()
        return attempt

    async def get_unpassed_blocking_checkpoints(
        self, material_id: uuid.UUID, user_id: uuid.UUID
    ) -> List[uuid.UUID]:
        chk_stmt = select(MaterialCheckpoint.id).where(
            MaterialCheckpoint.material_id == material_id,
            MaterialCheckpoint.is_blocking.is_(True),
        )
        blocking_ids = [row[0] for row in (await self.db.execute(chk_stmt)).fetchall()]
        if not blocking_ids:
            return []

        pass_stmt = select(StudentCheckpointAttempt.checkpoint_id).where(
            StudentCheckpointAttempt.user_id == user_id,
            StudentCheckpointAttempt.checkpoint_id.in_(blocking_ids),
            StudentCheckpointAttempt.is_correct.is_(True),
        )
        passed_ids = {row[0] for row in (await self.db.execute(pass_stmt)).fetchall()}
        return [cid for cid in blocking_ids if cid not in passed_ids]

    async def get_unpassed_required_socratic_sections(
        self, material_id: uuid.UUID, user_id: uuid.UUID
    ) -> List[int]:
        ex_stmt = select(SocraticExercise.id, SocraticExercise.section_index).where(
            SocraticExercise.material_id == material_id,
            SocraticExercise.archived_at.is_(None),
            SocraticExercise.is_required.is_(True),
        )
        exercises = (await self.db.execute(ex_stmt)).all()
        if not exercises:
            return []

        ex_ids = [row[0] for row in exercises]
        closed_stmt = select(SocraticSession.exercise_id).where(
            SocraticSession.user_id == user_id,
            SocraticSession.exercise_id.in_(ex_ids),
            SocraticSession.state == "CLOSED",
        )
        closed_ids = {row[0] for row in (await self.db.execute(closed_stmt)).fetchall()}
        return [section_idx for ex_id, section_idx in exercises if ex_id not in closed_ids]
