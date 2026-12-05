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

"""REST API router for Course, Syllabus, Learning Objectives, Roster, and Groups."""

from decimal import Decimal
from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService, provide_course_roles_for_identity
from app.modules.course.roster_ingestion import build_roster_template_xlsx
from app.modules.course.schemas import (
    CourseCloneRequest,
    CourseCreate,
    CourseDetail,
    CourseStatusUpdateRequest,
    CourseSummary,
    GroupPartitionPreviewRequest,
    GroupSetResponse,
    GroupSetSaveRequest,
    JoinCodeResponse,
    JoinCodeSettingsRequest,
    JoinCourseRequest,
    LOCreate,
    LOOrderUpdateRequest,
    LOResponse,
    LOUpdate,
    RosterImportResult,
    RosterItemResponse,
    RosterPageResponse,
    RosterPreviewResponse,
    RosterStudentCreate,
    SyllabusImportTemplateRequest,
    SyllabusImportTemplateResponse,
    SyllabusUpdate,
)
from app.modules.course.service import (
    CourseService,
    GroupService,
    LearningObjectiveService,
    RosterService,
)
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.identity.service import register_course_roles_provider

# Wire cross-context callback so identity JWT & /me populate contextual course_roles
register_course_roles_provider(provide_course_roles_for_identity)

from app.modules.course.announcement_router import announcement_router

router = APIRouter(prefix="/api/v1/courses", tags=["Course & Roster Management"])
router.include_router(announcement_router)

from app.modules.course.routers.lo_router import router as lo_router
from app.modules.course.routers.roster_group_router import router as roster_group_router
router.include_router(lo_router)
router.include_router(roster_group_router)

@router.get("", response_model=List[CourseSummary])
async def list_courses(
    role: Optional[str] = Query(None, description="Filter by contextual role: INSTRUCTOR or STUDENT"),
    course_status: Optional[str] = Query(None, alias="status", description="Filter by lifecycle status"),
    q: Optional[str] = Query(None, description="Search by course name or code"),
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[CourseSummary]:
    return await CourseService(db).list_courses(
        actor=current.user,
        role_filter=role,
        status_filter=course_status,
        search_query=q,
    )


@router.post("", response_model=CourseDetail, status_code=status.HTTP_201_CREATED)
async def create_course(
    payload: CourseCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CourseDetail:
    return await CourseService(db).create_course(payload, current.user)


@router.get("/templates", response_model=List[CourseSummary])
async def list_templates(
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[CourseSummary]:
    return await CourseService(db).list_templates(current.user)


@router.post("/clone", response_model=CourseDetail, status_code=status.HTTP_201_CREATED)
async def clone_course_template(
    payload: CourseCloneRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CourseDetail:
    return await CourseService(db).clone_from_template(payload, current.user)


@router.get("/{course_id}", response_model=CourseDetail)
async def get_course_detail(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CourseDetail:
    return await CourseService(db).get_course_detail(course_id, current.user)


@router.put("/{course_id}/syllabus", response_model=CourseDetail)
async def update_syllabus(
    course_id: uuid.UUID,
    payload: SyllabusUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CourseDetail:
    return await CourseService(db).update_syllabus(course_id, payload, current.user)


@router.post("/{course_id}/syllabus/import-template", response_model=SyllabusImportTemplateResponse)
async def import_syllabus_template(
    course_id: uuid.UUID,
    payload: SyllabusImportTemplateRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SyllabusImportTemplateResponse:
    return await CourseService(db).import_syllabus_from_template(
        course_id=course_id,
        template_id=payload.template_id,
        actor=current.user,
    )


@router.post("/{course_id}/status", response_model=CourseDetail)
async def transition_course_status(
    course_id: uuid.UUID,
    payload: CourseStatusUpdateRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CourseDetail:
    return await CourseService(db).transition_status(
        course_id=course_id,
        target_status=payload.target_status,
        actor=current.user,
    )


# ------------------------------------------------------------------
# Learning Objectives (LOs)
# ------------------------------------------------------------------
