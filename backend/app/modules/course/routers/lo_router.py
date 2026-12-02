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

router = APIRouter()

class LearningObjectiveMappingPayload(BaseModel):
    assignment_ids: list[uuid.UUID] = Field(default_factory=list)
    question_ids: list[uuid.UUID] = Field(default_factory=list)
    contribution_weight: Decimal = Field(default=Decimal("1"), gt=0, lt=1000, decimal_places=3)


@router.put("/{course_id}/learning-objectives/{lo_id}/mappings")
async def replace_learning_objective_mappings(
    course_id: uuid.UUID, lo_id: uuid.UUID, payload: LearningObjectiveMappingPayload,
    current: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """Replace assignment/question LO links for a course LO atomically."""
    await CoursePublicService(db).assert_course_role(
        course_id, current.user.id, {ContextualRole.INSTRUCTOR},
        is_admin=current.user.system_role in {"ADMIN", "SUPER_ADMIN"},
    )
    lo = await db.scalar(text("""
        SELECT id FROM course.learning_objectives WHERE id=:lo AND course_id=:course FOR UPDATE
    """), {"lo": lo_id, "course": course_id})
    if lo is None:
        raise HTTPException(404, "Chuẩn đầu ra không thuộc môn học.")

    assignments = set(payload.assignment_ids)
    questions = set(payload.question_ids)
    params = {"course": course_id, "assignments": list(assignments), "questions": list(questions)}
    valid_assignments = set((await db.scalars(text("""
        SELECT id FROM assessment.assignments WHERE course_id=:course
          AND id=ANY(CAST(:assignments AS uuid[]))
    """), params)).all())
    valid_questions = set((await db.scalars(text("""
        SELECT q.id FROM examination.questions q
        JOIN examination.question_banks b ON b.id=q.bank_id
        WHERE b.course_id=:course AND q.is_active AND q.id=ANY(CAST(:questions AS uuid[]))
    """), params)).all())
    if assignments != valid_assignments or questions != valid_questions:
        raise HTTPException(422, "Bài tập hoặc câu hỏi không hợp lệ trong môn học này.")

    await db.execute(text("""
        DELETE FROM assessment.assignment_learning_objectives WHERE lo_id=:lo AND milestone_id IS NULL
          AND assignment_id IN (SELECT id FROM assessment.assignments WHERE course_id=:course)
    """), {"lo": lo_id, "course": course_id})
    await db.execute(text("""
        DELETE FROM examination.question_learning_objectives WHERE lo_id=:lo
          AND question_id IN (SELECT q.id FROM examination.questions q
            JOIN examination.question_banks b ON b.id=q.bank_id WHERE b.course_id=:course)
    """), {"lo": lo_id, "course": course_id})
    if assignments:
        await db.execute(text("""
            INSERT INTO assessment.assignment_learning_objectives (assignment_id, lo_id, contribution_weight)
            VALUES (:activity,:lo,:weight)
        """), [{"activity": value, "lo": lo_id, "weight": payload.contribution_weight}
               for value in sorted(assignments)])
    if questions:
        await db.execute(text("""
            INSERT INTO examination.question_learning_objectives (question_id, lo_id, source, is_confirmed)
            VALUES (:activity,:lo,'INSTRUCTOR',true)
        """), [{"activity": value, "lo": lo_id} for value in sorted(questions)])
    await db.commit()
    return {"course_id": course_id, "lo_id": lo_id, "assignment_ids": sorted(assignments),
            "question_ids": sorted(questions)}



# ------------------------------------------------------------------
# Static routes (declared before /{course_id} to prevent UUID clash)
# ------------------------------------------------------------------
@router.get("/{course_id}/learning-objectives", response_model=List[LOResponse])
async def list_learning_objectives(
    course_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[LOResponse]:
    return await LearningObjectiveService(db).list_los(course_id, current.user)


@router.post(
    "/{course_id}/learning-objectives",
    response_model=LOResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_learning_objective(
    course_id: uuid.UUID,
    payload: LOCreate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> LOResponse:
    return await LearningObjectiveService(db).create_lo(course_id, payload, current.user)


@router.put("/{course_id}/learning-objectives/order", status_code=status.HTTP_204_NO_CONTENT)
async def reorder_learning_objectives(
    course_id: uuid.UUID,
    payload: LOOrderUpdateRequest,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await LearningObjectiveService(db).reorder_los(course_id, payload.ordered_ids, current.user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/{course_id}/learning-objectives/{lo_id}", response_model=LOResponse)
async def update_learning_objective(
    course_id: uuid.UUID,
    lo_id: uuid.UUID,
    payload: LOUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> LOResponse:
    return await LearningObjectiveService(db).update_lo(course_id, lo_id, payload, current.user)


@router.delete(
    "/{course_id}/learning-objectives/{lo_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_learning_objective(
    course_id: uuid.UUID,
    lo_id: uuid.UUID,
    current: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await LearningObjectiveService(db).delete_lo(course_id, lo_id, current.user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------
# Join Code & Roster Management
# ------------------------------------------------------------------
