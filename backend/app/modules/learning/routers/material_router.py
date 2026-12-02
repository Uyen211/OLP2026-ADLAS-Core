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

"""FastAPI router for Learning Materials, File Upload/Preview, and Completion."""

import mimetypes
import os
import uuid
from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.routers.module_router import _is_admin
from app.modules.learning.schemas import (
    MaterialCreate,
    MaterialResponse,
    MaterialStructuredContentResponse,
    MaterialUpdate,
    MaterialUploadResponse,
    PublishToggleRequest,
)
from app.modules.learning.service import LearningMaterialService

router = APIRouter()

_MEDIA_TYPE_MAP = {
    ".pdf": "application/pdf",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".ppt": "application/vnd.ms-powerpoint",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
}


def _resolve_media_type(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()
    if ext in _MEDIA_TYPE_MAP:
        return _MEDIA_TYPE_MAP[ext]
    guessed, _ = mimetypes.guess_type(file_path)
    return guessed or "application/octet-stream"


@router.post("/modules/{module_id}/materials", response_model=MaterialResponse, status_code=status.HTTP_201_CREATED)
async def create_learning_material(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    payload: MaterialCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningMaterialService(db).create_material(
        course_id=course_id,
        module_id=module_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/modules/{module_id}/materials/upload", response_model=MaterialUploadResponse)
async def upload_material_file(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningMaterialService(db).upload_material_file(
        course_id=course_id,
        module_id=module_id,
        file=file,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}", response_model=MaterialResponse)
async def get_material_detail(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningMaterialService(db).get_material_detail(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}/download")
async def download_material_file(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    file_path = await LearningMaterialService(db).get_material_file_path(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    return FileResponse(path=file_path, filename=os.path.basename(file_path))


@router.get("/materials/{material_id}/preview")
async def preview_material_file(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    file_path = await LearningMaterialService(db).get_material_file_path(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    filename = os.path.basename(file_path)
    return FileResponse(
        path=file_path,
        media_type=_resolve_media_type(file_path),
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.get("/materials/{material_id}/structured-content", response_model=MaterialStructuredContentResponse)
async def get_material_structured_content(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningMaterialService(db).get_material_structured_content(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}/pages/{page_index}/image")
async def get_pdf_page_image(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    page_index: int,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    img_path = await LearningMaterialService(db).get_pdf_page_image_path(
        course_id=course_id,
        material_id=material_id,
        page_index=page_index,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    return FileResponse(path=img_path, media_type="image/png")


@router.put("/materials/{material_id}", response_model=MaterialResponse)
async def update_material_metadata(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: MaterialUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningMaterialService(db).update_material(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.delete("/materials/{material_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_learning_material(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await LearningMaterialService(db).delete_material(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.patch("/materials/{material_id}/publish", response_model=MaterialResponse)
async def toggle_material_publish_status(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: PublishToggleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    return await LearningMaterialService(db).toggle_publish(
        course_id=course_id,
        material_id=material_id,
        is_published=payload.is_published,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/materials/{material_id}/complete")
async def complete_learning_material(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await LearningMaterialService(db).complete_material(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    return {"status": "completed", "material_id": str(material_id)}
