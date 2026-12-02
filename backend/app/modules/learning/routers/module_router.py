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

"""FastAPI router for Learning Modules."""

from typing import List
import uuid
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.schemas import (
    ModuleCreate,
    ModuleReorderRequest,
    ModuleResponse,
    ModuleUpdate,
    PublishToggleRequest,
)
from app.modules.learning.service import LearningModuleService

router = APIRouter()


def _is_admin(current_user: CurrentUser) -> bool:
    return (getattr(current_user.user, "system_role", "") or "").upper() == "ADMIN"


@router.get("/modules", response_model=List[ModuleResponse])
async def list_course_modules(
    course_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningModuleService(db).list_modules(
        course_id=course_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/modules", response_model=ModuleResponse, status_code=status.HTTP_201_CREATED)
async def create_course_module(
    course_id: uuid.UUID,
    payload: ModuleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningModuleService(db).create_module(
        course_id=course_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.put("/modules/reorder", response_model=List[ModuleResponse])
async def reorder_course_modules(
    course_id: uuid.UUID,
    payload: ModuleReorderRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningModuleService(db).reorder_modules(
        course_id=course_id,
        ordered_ids=payload.module_ids,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/modules/{module_id}", response_model=ModuleResponse)
async def get_module_detail(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningModuleService(db).get_module_detail(
        course_id=course_id,
        module_id=module_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.put("/modules/{module_id}", response_model=ModuleResponse)
async def update_module_metadata(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    payload: ModuleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningModuleService(db).update_module(
        course_id=course_id,
        module_id=module_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.delete("/modules/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_course_module(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await LearningModuleService(db).delete_module(
        course_id=course_id,
        module_id=module_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.patch("/modules/{module_id}/publish", response_model=ModuleResponse)
async def toggle_module_publish_status(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    payload: PublishToggleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningModuleService(db).toggle_publish(
        course_id=course_id,
        module_id=module_id,
        is_published=payload.is_published,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
