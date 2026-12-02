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

"""FastAPI router for Interactive Checkpoints and AI Section/Checkpoint Suggestions."""

from typing import List, Union
import uuid
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.routers.module_router import _is_admin
from app.modules.learning.schemas import (
    BatchCheckpointCreateRequest,
    BatchCheckpointCreateResponse,
    CheckpointCreate,
    CheckpointInstructorResponse,
    CheckpointStudentResponse,
    CheckpointSubmitRequest,
    CheckpointSubmitResponse,
    CheckpointSuggestionItem,
    CheckpointSuggestionsResponse,
    CheckpointUpdate,
    GenerateCheckpointSuggestionsRequest,
    MaterialSectionsResponse,
    SuggestPageCheckpointRequest,
)
from app.modules.learning.service import LearningCheckpointService

router = APIRouter()


@router.get(
    "/materials/{material_id}/checkpoints",
    response_model=Union[List[CheckpointInstructorResponse], List[CheckpointStudentResponse]],
)
async def list_material_checkpoints(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningCheckpointService(db).list_checkpoints(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/checkpoints",
    response_model=CheckpointInstructorResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_material_checkpoint(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: CheckpointCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningCheckpointService(db).create_checkpoint(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.put("/checkpoints/{checkpoint_id}", response_model=CheckpointInstructorResponse)
async def update_material_checkpoint(
    course_id: uuid.UUID,
    checkpoint_id: uuid.UUID,
    payload: CheckpointUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningCheckpointService(db).update_checkpoint(
        course_id=course_id,
        checkpoint_id=checkpoint_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.delete("/checkpoints/{checkpoint_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_material_checkpoint(
    course_id: uuid.UUID,
    checkpoint_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await LearningCheckpointService(db).delete_checkpoint(
        course_id=course_id,
        checkpoint_id=checkpoint_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/checkpoints/{checkpoint_id}/submit", response_model=CheckpointSubmitResponse)
async def submit_checkpoint_answer(
    course_id: uuid.UUID,
    checkpoint_id: uuid.UUID,
    payload: CheckpointSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningCheckpointService(db).submit_checkpoint(
        course_id=course_id,
        checkpoint_id=checkpoint_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}/sections", response_model=MaterialSectionsResponse)
async def get_material_sections(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningCheckpointService(db).get_material_sections(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/materials/{material_id}/generate-checkpoint-suggestions", response_model=CheckpointSuggestionsResponse)
async def generate_checkpoint_suggestions(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: GenerateCheckpointSuggestionsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await ExaminationPublicService(db).assert_socratic_allowed(current_user.user.id)
    return await LearningCheckpointService(db).generate_checkpoint_suggestions(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/pages/{page_index}/suggest-checkpoint",
    response_model=CheckpointSuggestionItem,
)
async def suggest_page_checkpoint(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    page_index: int,
    payload: SuggestPageCheckpointRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await ExaminationPublicService(db).assert_socratic_allowed(current_user.user.id)
    return await LearningCheckpointService(db).suggest_page_checkpoint(
        course_id=course_id,
        material_id=material_id,
        page_index=page_index,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/batch-checkpoints",
    response_model=BatchCheckpointCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def batch_create_checkpoints(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: BatchCheckpointCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningCheckpointService(db).batch_create_checkpoints(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
