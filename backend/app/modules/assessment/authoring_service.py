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

"""Assignment authoring service (T2-P-M3-01): schedule rules, Draft/Publish, Outbox events."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, Optional
import uuid
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.assessment.authoring_schemas import (
    AssignmentAuthoringResponse,
    AssignmentCreateRequest,
    AssignmentDeleteResponse,
    AssignmentUpdateRequest,
    MilestoneResponse,
    MilestonesBatchCreateRequest,
)
from app.modules.assessment.exceptions import (
    AssessmentNotFoundException,
    AssignmentHasSubmissionsException,
    InvalidAssignmentScheduleException,
    InvalidMilestoneDatesException,
    InvalidMilestoneWeightsException,
)
from app.modules.assessment.models import Assignment, AssignmentMilestone, AssignmentSubmission
from app.modules.assessment.repository import AssessmentRepository
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService

ADMIN_ROLES = {"ADMIN", "SUPER_ADMIN"}
EVENT_ASSIGNMENT_PUBLISHED = "assessment.assignment_published"


def _canonical_grade_category(value: Optional[str]) -> Optional[str]:
    if value == "HOMEWORK":
        return "ASSIGNMENT"
    return value


def is_system_admin(user: Any) -> bool:
    return str(getattr(user, "system_role", "") or "").upper() in ADMIN_ROLES


def _aware(value: Optional[datetime]) -> Optional[datetime]:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def validate_schedule(
    available_from: Optional[datetime],
    due_date: datetime,
    until_date: Optional[datetime],
) -> None:
    """E-ASN-01: require available_from <= due_date <= until_date."""
    due = _aware(due_date)
    until = _aware(until_date)
    avail = _aware(available_from)
    if until is not None and until < due:
        raise InvalidAssignmentScheduleException(
            "Until Date must be greater than or equal to Due Date."
        )
    if avail is not None and due < avail:
        raise InvalidAssignmentScheduleException(
            "Due Date must be greater than or equal to Available From."
        )


class AssignmentAuthoringService:
    """Business logic for creating, editing, publishing and deleting assignments."""

    def __init__(
        self,
        db: AsyncSession,
        repo: Optional[AssessmentRepository] = None,
        course_service: Optional[CoursePublicService] = None,
    ):
        self.db = db
        self.repo = repo or AssessmentRepository(db)
        self.course_service = course_service or CoursePublicService(db)

    async def _assert_instructor(self, course_id: uuid.UUID, user: Any) -> None:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user.id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_system_admin(user),
        )

    async def _load_assignment(self, assignment_id: uuid.UUID) -> Assignment:
        assignment = await self.repo.get_assignment(assignment_id)
        if assignment is None:
            raise AssessmentNotFoundException(str(assignment_id))
        return assignment

    async def _resolve_or_create_group(self, course_id: uuid.UUID, category_raw: Optional[str], has_weight: bool):
        from sqlalchemy import select
        from app.modules.gradebook.models import GradebookGroup
        expected_scope = {
            "ASSIGNMENT": "assignments",
            "HOMEWORK": "assignments",
            "MIDTERM": "midterm",
            "FINAL": "final",
        }.get((category_raw or "").upper(), "assignments")
        group = await self.db.scalar(
            select(GradebookGroup)
            .where(
                GradebookGroup.course_id == course_id,
                GradebookGroup.category_scope == expected_scope,
                GradebookGroup.is_active.is_(True),
            )
            .order_by(GradebookGroup.id.asc())
            .limit(1)
        )
        if not isinstance(group, GradebookGroup):
            labels = {"assignments": "Bài tập", "midterm": "Giữa kỳ", "final": "Cuối kỳ"}
            group = GradebookGroup(
                course_id=course_id,
                group_name=labels.get(expected_scope, "Bài tập"),
                category_scope=expected_scope,
                category_key=expected_scope,
                weight_percent=Decimal("100"),
                distribution_mode="CUSTOM" if has_weight else "EQUAL",
                is_active=True,
                version=1,
            )
            self.db.add(group)
            await self.db.flush()
        return group

    async def _sync_gradebook_column(self, assignment: Assignment) -> None:
        from sqlalchemy import select
        from app.modules.gradebook.models import GradebookGroup
        from app.modules.gradebook.public_api import GradebookPublicService
        public_gb = GradebookPublicService(self.db)
        if (assignment.submission_schedule_mode or "SINGLE").upper() == "MILESTONES":
            ms_rows = list((await self.db.execute(
                select(AssignmentMilestone)
                .where(AssignmentMilestone.assignment_id == assignment.id)
                .order_by(AssignmentMilestone.sort_order.asc())
            )).scalars().all())
            for ms in ms_rows:
                if not ms.is_graded or (ms.grade_category or "").upper() == "PRACTICE":
                    continue
                grp = await self._resolve_or_create_group(assignment.course_id, ms.grade_category, ms.weight_percent is not None)
                w = Decimal(str(ms.weight_percent)) if ms.weight_percent is not None and ms.weight_percent > 0 else None
                await public_gb.register_source_column(
                    course_id=assignment.course_id,
                    group_id=grp.id,
                    item_type="ASSIGNMENT",
                    item_id=ms.id,
                    title=f"{assignment.title} — {ms.title}",
                    max_points=Decimal(str(assignment.max_points or 10)),
                    weight_within_group=w,
                )
            return
        if not (assignment.is_graded and assignment.grade_category != "PRACTICE"):
            return
        if not assignment.grade_group_id:
            group = await self._resolve_or_create_group(assignment.course_id, assignment.grade_category, assignment.weight_percent is not None)
            assignment.grade_group_id = group.id
        group = await self.db.get(GradebookGroup, assignment.grade_group_id)
        if group is None or group.course_id != assignment.course_id:
            raise HTTPException(status_code=422, detail="Nhóm điểm đã chọn không hợp lệ cho lớp học phần này.")
        weight = Decimal(str(assignment.weight_percent)) if assignment.weight_percent is not None else None
        await public_gb.register_source_column(
            course_id=assignment.course_id,
            group_id=assignment.grade_group_id,
            item_type="ASSIGNMENT",
            item_id=assignment.id,
            title=assignment.title,
            max_points=Decimal(str(assignment.max_points)),
            weight_within_group=weight,
        )

    async def _emit_published(self, assignment: Assignment, actor_id: uuid.UUID) -> None:
        if not assignment.instructions or not assignment.instructions.strip():
            raise HTTPException(status_code=422, detail="Hoàn thiện nội dung hướng dẫn trước khi xuất bản.")
        await self._sync_gradebook_column(assignment)
        payload: Dict[str, Any] = {
            "assignment_id": str(assignment.id),
            "course_id": str(assignment.course_id),
            "title": assignment.title,
            "due_date": assignment.due_date.isoformat() if assignment.due_date else None,
            "ai_policy_level": assignment.ai_policy_level,
            "published_by": str(actor_id),
        }
        await self.repo.add_outbox_event(
            EVENT_ASSIGNMENT_PUBLISHED, "assignment", assignment.id, payload
        )

    async def create_assignment(
        self,
        course_id: uuid.UUID,
        user: Any,
        payload: AssignmentCreateRequest,
    ) -> AssignmentAuthoringResponse:
        await self._assert_instructor(course_id, user)
        # The workspace permits a minimal draft without a schedule. The
        # non-null DB column receives a provisional date; publishing requires
        # the instructor to replace/confirm the schedule through the checklist.
        due_date = payload.due_date or (datetime.now(timezone.utc) + timedelta(days=7))
        until_date = payload.until_date or (due_date + timedelta(days=5))
        validate_schedule(payload.available_from, due_date, until_date)
        data = payload.model_dump(exclude={"publish", "grade_category"})
        data["due_date"] = due_date
        data["until_date"] = until_date
        data["until_date_source"] = "MANUAL" if payload.until_date is not None else "AUTO"
        data["is_graded"] = payload.grade_category != "PRACTICE"
        if payload.grade_category:
            data["grade_category"] = _canonical_grade_category(payload.grade_category)
            data["is_graded"] = payload.grade_category != "PRACTICE"
        assignment = Assignment(
            id=uuid.uuid4(),
            course_id=course_id,
            created_by=user.id,
            is_published=bool(payload.publish),
            **data,
        )
        await self.repo.create_assignment(assignment)
        if payload.publish:
            await self._emit_published(assignment, user.id)
        if assignment.is_published:
            await self.db.flush()
            await self._sync_gradebook_column(assignment)
        await self.db.commit()
        return AssignmentAuthoringResponse.model_validate(assignment)

    async def update_assignment(
        self,
        assignment_id: uuid.UUID,
        user: Any,
        payload: AssignmentUpdateRequest,
    ) -> AssignmentAuthoringResponse:
        assignment = await self._load_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, user)
        changes = payload.model_dump(exclude_unset=True)
        grade_cat = changes.pop("grade_category", None)
        if grade_cat:
            changes["grade_category"] = _canonical_grade_category(grade_cat)
            changes["is_graded"] = grade_cat != "PRACTICE"
        # Non-nullable columns must not be reset to None.
        for key in list(changes):
            if changes[key] is None and key not in {
                "available_from",
                "until_date",
                "attachment_url",
                "grade_group_id",
                "max_attempts",
            }:
                changes.pop(key)
        if "until_date" in changes:
            changes["until_date_source"] = "MANUAL" if changes["until_date"] is not None else "AUTO"
            if changes["until_date"] is None:
                changes["until_date"] = changes.get("due_date", assignment.due_date) + timedelta(days=5)
        elif "due_date" in changes and assignment.until_date_source == "AUTO":
            changes["until_date"] = changes["due_date"] + timedelta(days=5)
        validate_schedule(
            changes.get("available_from", assignment.available_from),
            changes.get("due_date", assignment.due_date),
            changes.get("until_date", assignment.until_date),
        )
        await self.repo.update_assignment(assignment, **changes)
        if assignment.is_published:
            await self.db.flush()
            await self._sync_gradebook_column(assignment)
        await self.db.commit()
        return AssignmentAuthoringResponse.model_validate(assignment)

    async def publish_assignment(
        self, assignment_id: uuid.UUID, user: Any
    ) -> AssignmentAuthoringResponse:
        assignment = await self._load_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, user)
        if not assignment.is_published:
            validate_schedule(
                assignment.available_from, assignment.due_date, assignment.until_date
            )
            await self.repo.set_published(assignment, True)
            await self._emit_published(assignment, user.id)
            await self.db.commit()
        return AssignmentAuthoringResponse.model_validate(assignment)

    async def delete_assignment(
        self, assignment_id: uuid.UUID, user: Any
    ) -> AssignmentDeleteResponse:
        assignment = await self._load_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, user)
        count = await self.repo.count_submissions(assignment_id)
        if count > 0:
            raise AssignmentHasSubmissionsException(count)
        await self.repo.delete_assignment_if_no_submissions(assignment_id)
        await self.db.commit()
        return AssignmentDeleteResponse(id=assignment_id)

    async def create_milestones(
        self,
        assignment_id: uuid.UUID,
        user: Any,
        payload: MilestonesBatchCreateRequest,
    ) -> list[MilestoneResponse]:
        """Configure milestones for an assignment with sum(weights)==100%."""
        assignment = await self._load_assignment(assignment_id)
        await self._assert_instructor(assignment.course_id, user)

        total_weight = sum(m.weight_percent for m in payload.milestones if m.is_graded)
        if any(not m.is_graded and m.weight_percent != 0 for m in payload.milestones):
            raise InvalidMilestoneWeightsException(float(total_weight))
        if any(m.is_graded for m in payload.milestones) and total_weight != 100:
            raise InvalidMilestoneWeightsException(float(total_weight))

        for m in payload.milestones:
            due = _aware(m.due_date)
            until = _aware(m.until_date)
            if until and due and until < due:
                raise InvalidMilestoneDatesException("Milestone until_date cannot be earlier than due_date.")

        from sqlalchemy import delete, select, func
        existing_result = await self.db.execute(
            select(AssignmentMilestone)
            .where(AssignmentMilestone.assignment_id == assignment_id)
            .with_for_update()
        )
        existing = {row.id: row for row in existing_result.scalars().all()}
        supplied_ids = {m.id for m in payload.milestones if m.id is not None}
        removed_ids = set(existing) - supplied_ids
        for removed_id in removed_ids:
            submission_count = await self.db.scalar(
                select(func.count(AssignmentSubmission.id)).where(
                    AssignmentSubmission.milestone_id == removed_id
                )
            )
            if submission_count:
                raise InvalidMilestoneDatesException(
                    "Không thể xóa mốc đã có bài nộp; hãy giữ mốc và chuyển sang không tính điểm nếu cần."
                )
        if removed_ids:
            await self.db.execute(delete(AssignmentMilestone).where(AssignmentMilestone.id.in_(removed_ids)))
        created: list[AssignmentMilestone] = []
        for item in payload.milestones:
            if item.id is not None and item.id not in existing:
                raise InvalidMilestoneDatesException("Mốc bài tập không thuộc bài tập này.")
            ms = existing.get(item.id) if item.id else None
            if ms is None:
                ms = AssignmentMilestone(assignment_id=assignment.id)
                self.db.add(ms)
            ms.title = item.title
            ms.note = item.note
            ms.guide_artifact_key = item.guide_artifact_key
            ms.weight_percent = item.weight_percent if item.is_graded else Decimal("0")
            ms.is_graded = item.is_graded
            ms.grade_category = item.grade_category if item.is_graded else None
            ms.due_date = item.due_date
            if item.until_date is not None:
                if ms.until_date != item.until_date or ms.until_date_source != "AUTO":
                    ms.until_date_source = "MANUAL"
                ms.until_date = item.until_date
            elif ms.until_date_source in {"MANUAL", "LEGACY"} and ms.until_date is not None:
                validate_schedule(None, item.due_date, ms.until_date)
            else:
                ms.until_date = item.due_date + timedelta(days=5)
                ms.until_date_source = "AUTO"
            ms.sort_order = item.sort_order
            ms.is_viva_required = item.is_viva_required
            ms.viva_difficulty = item.viva_difficulty
            ms.viva_question_count = item.viva_question_count
            created.append(ms)

        if assignment.is_published:
            await self.db.flush()
            await self._sync_gradebook_column(assignment)
        await self.db.commit()
        for ms in created:
            await self.db.refresh(ms)

        return [MilestoneResponse.model_validate(m) for m in created]

    async def list_milestones(self, assignment_id: uuid.UUID, user: Any = None) -> list[MilestoneResponse]:
        """List all milestones for an assignment in order."""
        from sqlalchemy import select
        assignment = await self._load_assignment(assignment_id)
        if user is not None and not is_system_admin(user):
            role = await self.course_service.assert_course_role(
                course_id=assignment.course_id,
                user_id=user.id,
                allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.TA, ContextualRole.STUDENT],
            )
            if role == ContextualRole.STUDENT and not assignment.is_published:
                raise AssessmentNotFoundException("Bai tap khong ton tai hoac chua duoc xuat ban.")
        stmt = (
            select(AssignmentMilestone)
            .where(AssignmentMilestone.assignment_id == assignment_id)
            .order_by(AssignmentMilestone.sort_order.asc())
        )
        res = await self.db.execute(stmt)
        milestones = list(res.scalars().all())
        return [MilestoneResponse.model_validate(m) for m in milestones]
