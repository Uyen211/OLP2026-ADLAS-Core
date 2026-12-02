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

"""Module, Material, and Progress repository mixin for LearningRepository."""

from typing import List, Optional
import uuid
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.modules.learning.models import (
    LearningMaterial,
    LearningModule,
    SocraticExercise,
    SocraticSession,
    SocraticTurn,
)


class ModuleRepoMixin:
    """Encapsulates async SQL queries for learning modules, materials, and completion."""

    db: AsyncSession

    async def get_module(
        self,
        module_id: uuid.UUID,
        include_materials: bool = True,
        *,
        for_update: bool = False,
    ) -> Optional[LearningModule]:
        """Fetch module by id with optional eager loading of materials."""
        stmt = select(LearningModule).where(LearningModule.id == module_id)
        if include_materials:
            stmt = stmt.options(selectinload(LearningModule.materials))
        if for_update:
            stmt = stmt.with_for_update().execution_options(populate_existing=True)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_modules(
        self,
        course_id: uuid.UUID,
        is_published_only: bool = False,
    ) -> List[LearningModule]:
        """List all modules for a course, ordered by order_index and created_at."""
        stmt = (
            select(LearningModule)
            .where(LearningModule.course_id == course_id)
            .options(selectinload(LearningModule.materials))
            .order_by(LearningModule.order_index.asc(), LearningModule.created_at.asc())
        )
        if is_published_only:
            stmt = stmt.where(LearningModule.is_published.is_(True))
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def create_module(self, module: LearningModule) -> LearningModule:
        self.db.add(module)
        await self.db.flush()
        return module

    async def update_module(self, module: LearningModule) -> LearningModule:
        await self.db.flush()
        return module

    async def delete_module(self, module: LearningModule) -> None:
        await self.db.delete(module)
        await self.db.flush()

    async def get_max_order_index(self, course_id: uuid.UUID) -> int:
        stmt = select(func.coalesce(func.max(LearningModule.order_index), 0)).where(
            LearningModule.course_id == course_id
        )
        result = await self.db.execute(stmt)
        return int(result.scalar_one())

    async def reorder_modules(self, course_id: uuid.UUID, ordered_ids: List[uuid.UUID]) -> None:
        for idx, mod_id in enumerate(ordered_ids, start=1):
            stmt = select(LearningModule).where(
                LearningModule.id == mod_id,
                LearningModule.course_id == course_id,
            )
            mod = (await self.db.execute(stmt)).scalar_one_or_none()
            if mod:
                mod.order_index = idx
        await self.db.flush()

    async def get_material(
        self, material_id: uuid.UUID, *, for_update: bool = False
    ) -> Optional[LearningMaterial]:
        stmt = select(LearningMaterial).where(LearningMaterial.id == material_id)
        if for_update:
            stmt = stmt.with_for_update().execution_options(populate_existing=True)
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def lock_module_materials(self, module_id: uuid.UUID) -> list[uuid.UUID]:
        stmt = (
            select(LearningMaterial.id)
            .where(LearningMaterial.module_id == module_id)
            .order_by(LearningMaterial.id)
            .with_for_update()
        )
        return list((await self.db.scalars(stmt)).all())

    async def has_socratic_evidence(self, material_ids: list[uuid.UUID]) -> bool:
        submitted = (
            select(SocraticTurn.id)
            .join(SocraticSession, SocraticSession.id == SocraticTurn.session_id)
            .where(SocraticSession.material_id.in_(material_ids))
        )
        return bool(await self.db.scalar(select(submitted.exists())))

    async def has_active_socratic_exercises(self, material_id: uuid.UUID) -> bool:
        active = select(SocraticExercise.id).where(
            SocraticExercise.material_id == material_id,
            SocraticExercise.archived_at.is_(None),
        )
        return bool(await self.db.scalar(select(active.exists())))

    async def list_materials(
        self, module_id: uuid.UUID, is_published_only: bool = False
    ) -> List[LearningMaterial]:
        stmt = (
            select(LearningMaterial)
            .where(LearningMaterial.module_id == module_id)
            .order_by(LearningMaterial.created_at.asc())
        )
        if is_published_only:
            stmt = stmt.where(LearningMaterial.is_published.is_(True))
        return list((await self.db.execute(stmt)).scalars().all())

    async def create_material(self, material: LearningMaterial) -> LearningMaterial:
        self.db.add(material)
        await self.db.flush()
        return material

    async def update_material(self, material: LearningMaterial) -> LearningMaterial:
        await self.db.flush()
        return material

    async def delete_material(self, material: LearningMaterial) -> None:
        await self.db.delete(material)
        await self.db.flush()

    async def is_lo_referenced(self, lo_id: uuid.UUID) -> bool:
        """Protect LOs used by learning materials or active exercises (BR-LO-01)."""
        materials = select(LearningMaterial.id).where(LearningMaterial.lo_id == lo_id)
        exercises = select(SocraticExercise.id).where(
            SocraticExercise.lo_id == lo_id,
            SocraticExercise.archived_at.is_(None),
        )
        result = await self.db.execute(materials.union_all(exercises).limit(1))
        return result.scalar_one_or_none() is not None

    async def is_module_completed_by_user(self, module_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        mat_stmt = select(LearningMaterial.id).where(
            LearningMaterial.module_id == module_id,
            LearningMaterial.is_mandatory.is_(True),
            LearningMaterial.is_published.is_(True),
        )
        mandatory_ids = [row[0] for row in (await self.db.execute(mat_stmt)).fetchall()]
        if not mandatory_ids:
            return True

        prog_stmt = text("""
            SELECT COUNT(DISTINCT material_id)
            FROM learning.student_material_progress
            WHERE user_id = :user_id
              AND material_id = ANY(:mat_ids)
              AND is_completed = TRUE
        """)
        completed_count = (
            await self.db.execute(
                prog_stmt,
                {"user_id": str(user_id), "mat_ids": [str(m) for m in mandatory_ids]},
            )
        ).scalar() or 0
        return completed_count >= len(mandatory_ids)

    async def mark_material_completed(self, user_id: uuid.UUID, material_id: uuid.UUID) -> None:
        stmt = text("""
            INSERT INTO learning.student_material_progress (user_id, material_id, is_completed, completed_at)
            VALUES (:user_id, :material_id, TRUE, NOW())
            ON CONFLICT (user_id, material_id)
            DO UPDATE SET is_completed = TRUE, completed_at = NOW()
        """)
        await self.db.execute(stmt, {"user_id": str(user_id), "material_id": str(material_id)})
        await self.db.flush()
