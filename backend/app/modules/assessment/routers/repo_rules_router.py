# A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""REST router for configuring GitHub repository audit rules per assignment or milestone."""

from typing import List, Literal, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.assessment.models import Assignment, AssignmentMilestone
from app.modules.course.public_api import CoursePublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user

router = APIRouter()


class RepoRulesPayload(BaseModel):
    enabled: bool = True
    repo_name_pattern: Optional[str] = Field(None, max_length=200)
    required_structure: List[str] = Field(default_factory=list, max_length=30)
    file_naming_convention: Literal["NONE", "snake_case", "kebab-case", "camelCase", "PascalCase", "CUSTOM"] = "NONE"
    file_naming_pattern: Optional[str] = Field(None, max_length=300)


class RepoRulesResponse(BaseModel):
    assignment_id: uuid.UUID
    milestone_id: Optional[uuid.UUID] = None
    repo_rules: RepoRulesPayload


@router.get("/assignments/{assignment_id}/repo-rules", response_model=RepoRulesResponse)
async def get_assignment_repo_rules(
    assignment_id: uuid.UUID,
    milestone_id: Optional[uuid.UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    asg = await db.get(Assignment, assignment_id)
    if not asg:
        raise HTTPException(status_code=404, detail={"code": "E-ASSESSMENT-01", "message": "Không tìm thấy bài tập."})
    await CoursePublicService(db).assert_course_role(asg.course_id, current_user.user.id, {"INSTRUCTOR", "STUDENT"})
    raw = asg.repo_rules
    if milestone_id is not None:
        ms = await db.scalar(
            select(AssignmentMilestone).where(
                AssignmentMilestone.id == milestone_id,
                AssignmentMilestone.assignment_id == assignment_id,
            )
        )
        if not ms:
            raise HTTPException(status_code=404, detail={"code": "E-ASSESSMENT-01", "message": "Không tìm thấy giai đoạn bài tập."})
        raw = ms.repo_rules
    return RepoRulesResponse(
        assignment_id=assignment_id,
        milestone_id=milestone_id,
        repo_rules=RepoRulesPayload.model_validate(raw or {"enabled": False}),
    )


@router.put("/assignments/{assignment_id}/repo-rules", response_model=RepoRulesResponse, status_code=status.HTTP_200_OK)
async def update_assignment_repo_rules(
    assignment_id: uuid.UUID,
    payload: RepoRulesPayload,
    milestone_id: Optional[uuid.UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    asg = await db.get(Assignment, assignment_id)
    if not asg:
        raise HTTPException(status_code=404, detail={"code": "E-ASSESSMENT-01", "message": "Không tìm thấy bài tập."})
    await CoursePublicService(db).assert_course_role(asg.course_id, current_user.user.id, {"INSTRUCTOR"})
    data = payload.model_dump()
    if milestone_id is not None:
        ms = await db.scalar(
            select(AssignmentMilestone).where(
                AssignmentMilestone.id == milestone_id,
                AssignmentMilestone.assignment_id == assignment_id,
            )
        )
        if not ms:
            raise HTTPException(status_code=404, detail={"code": "E-ASSESSMENT-01", "message": "Không tìm thấy giai đoạn bài tập."})
        ms.repo_rules = data
    else:
        asg.repo_rules = data
    await db.commit()
    return RepoRulesResponse(assignment_id=assignment_id, milestone_id=milestone_id, repo_rules=payload)
