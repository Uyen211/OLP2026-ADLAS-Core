# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""REST API router for Course Announcements and Comments."""

from typing import List
import uuid
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.course.announcement_service import (
    AnnouncementCommentDTO,
    AnnouncementCreateRequest,
    AnnouncementDTO,
    AnnouncementUpdateRequest,
    CommentCreateRequest,
    CourseAnnouncementService,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user

announcement_router = APIRouter(tags=["Course Announcements"])


@announcement_router.get("/{course_id}/announcements", response_model=List[AnnouncementDTO])
async def list_course_announcements(
    course_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    return await CourseAnnouncementService(db).list_announcements(course_id, current.user)


@announcement_router.post(
    "/{course_id}/announcements",
    response_model=AnnouncementDTO,
    status_code=status.HTTP_201_CREATED,
)
async def create_course_announcement(
    course_id: uuid.UUID,
    payload: AnnouncementCreateRequest,
    db: AsyncSession = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    return await CourseAnnouncementService(db).create_announcement(course_id, current.user, payload)


@announcement_router.patch("/{course_id}/announcements/{announcement_id}", response_model=AnnouncementDTO)
async def update_course_announcement(
    course_id: uuid.UUID,
    announcement_id: uuid.UUID,
    payload: AnnouncementUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    return await CourseAnnouncementService(db).update_announcement(course_id, announcement_id, current.user, payload)


@announcement_router.delete("/{course_id}/announcements/{announcement_id}")
async def delete_course_announcement(
    course_id: uuid.UUID,
    announcement_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    return await CourseAnnouncementService(db).delete_announcement(course_id, announcement_id, current.user)


@announcement_router.post(
    "/{course_id}/announcements/{announcement_id}/comments",
    response_model=AnnouncementCommentDTO,
    status_code=status.HTTP_201_CREATED,
)
async def add_announcement_comment(
    course_id: uuid.UUID,
    announcement_id: uuid.UUID,
    payload: CommentCreateRequest,
    db: AsyncSession = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    return await CourseAnnouncementService(db).add_comment(course_id, announcement_id, current.user, payload)


@announcement_router.delete("/{course_id}/announcements/{announcement_id}/comments/{comment_id}")
async def delete_announcement_comment(
    course_id: uuid.UUID,
    announcement_id: uuid.UUID,
    comment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    return await CourseAnnouncementService(db).delete_comment(course_id, announcement_id, comment_id, current.user)
