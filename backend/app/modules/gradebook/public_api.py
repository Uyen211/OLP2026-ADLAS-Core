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

"""Stable Gradebook contract for Reporting, Assessment, and Examination contexts."""

from datetime import datetime, timezone
from decimal import Decimal
import uuid
from sqlalchemy import and_, func, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert as pg_insert
from fastapi import HTTPException
from app.modules.course.public_api import CoursePublicService
from app.modules.gradebook.contracts import CourseGradeMatrixDTO, GradebookLockDTO, GradeCellDTO, GradeColumnDTO
from app.modules.gradebook.models import CourseFinalGrade, CourseGradebookCategory, CourseGradebookLock, CourseGradebookVersion, Grade, GradeAuditLog, GradebookColumn, GradebookGroup, GradeCalculationRun
from app.modules.system.models import OutboxEvent


class GradebookPublicService:
    """Expose stable grade and lock snapshots without leaking ORM entities."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def _assert_unlocked(self, course_id: uuid.UUID) -> None:
        await self.db.execute(select(func.pg_advisory_xact_lock(
            func.hashtextextended(f"gradebook-final-lock:{course_id}", 0)
        )))
        lock = await self.db.get(CourseGradebookLock, course_id)
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise HTTPException(status_code=409, detail={"code": "E-GB-LOCKED", "message": "Sổ điểm đã khóa; không thể ghi dữ liệu học vụ."})

    async def attendance_column(self, course_id: uuid.UUID) -> uuid.UUID | None:
        """Find or create the configured attendance source within Gradebook."""
        await self._assert_unlocked(course_id)
        groups = (await self.db.execute(text("""SELECT id, distribution_mode FROM gradebook.gradebook_groups
            WHERE course_id=:c AND (category_key='attendance' OR category_scope='attendance') AND is_active=true
            ORDER BY id"""), {"c": course_id})).all()
        if not groups:
            await self.ensure_default_categories(course_id)
            groups = (await self.db.execute(text("""SELECT id, distribution_mode FROM gradebook.gradebook_groups
                WHERE course_id=:c AND (category_key='attendance' OR category_scope='attendance') AND is_active=true
                ORDER BY id"""), {"c": course_id})).all()
        if not groups:
            return None
        group_id, mode = groups[0]
        column = (await self.db.execute(text("""SELECT id FROM gradebook.gradebook_columns
            WHERE group_id=:g AND item_type='ATTENDANCE' AND is_active=true ORDER BY id LIMIT 1"""), {"g": group_id})).scalar_one_or_none()
        if column is not None:
            return column
        existing = (await self.db.execute(text("SELECT COUNT(*) FROM gradebook.gradebook_columns WHERE group_id=:g AND is_active=true"), {"g": group_id})).scalar_one()
        if existing:
            return None
        return (await self.db.execute(text("""INSERT INTO gradebook.gradebook_columns
            (course_id,group_id,item_type,title,max_points,is_muted,is_active,weight_within_group,multiplier)
            VALUES (:c,:g,'ATTENDANCE','Điểm chuyên cần',10,false,true,
                CASE WHEN :mode='CUSTOM' THEN 100 ELSE NULL END,
                CASE WHEN :mode='MULTIPLIER' THEN 1 ELSE NULL END) RETURNING id"""),
            {"c": course_id, "g": group_id, "mode": mode})).scalar_one()

    async def sync_attendance_score(self, *, course_id: uuid.UUID, column_id: uuid.UUID,
                                    user_id: uuid.UUID, score: Decimal, evidence: dict,
                                    actor_id: uuid.UUID | None) -> None:
        """Update a system attendance grade without overwriting a manual grade."""
        import json
        await self._assert_unlocked(course_id)
        await self.db.execute(text("""INSERT INTO gradebook.grades
            (column_id,user_id,official_score,rubric_scores,source_type,graded_by,graded_at)
            VALUES (:col,:u,:score,CAST(:evidence AS jsonb),'SYSTEM',:actor,NOW())
            ON CONFLICT (column_id,user_id) DO UPDATE SET official_score=EXCLUDED.official_score,
              rubric_scores=EXCLUDED.rubric_scores,graded_by=EXCLUDED.graded_by,graded_at=NOW()
              WHERE gradebook.grades.source_type='SYSTEM'"""),
            {"col": column_id, "u": user_id, "score": score,
             "evidence": json.dumps(evidence), "actor": actor_id})

    async def register_source_column(
        self, *, course_id: uuid.UUID, group_id: uuid.UUID, item_type: str,
        item_id: uuid.UUID, title: str, max_points: Decimal,
        weight_within_group: Decimal | None = None,
        multiplier: Decimal | None = None,
    ) -> GradebookColumn:
        """Idempotently register an Assessment/Examination source against its course group."""
        await self._assert_unlocked(course_id)
        group = await self.db.get(GradebookGroup, group_id)
        if group is None or group.course_id != course_id or not group.is_active:
            raise ValueError("Grade group is missing, inactive, or belongs to another course.")
        if max_points <= 0:
            raise ValueError("max_points must be positive.")
        if group.distribution_mode == "MULTIPLIER" and (multiplier is None or multiplier <= 0):
            raise ValueError("A positive multiplier is required by this grade group.")
        source_type = item_type.upper()
        if source_type not in {"ASSIGNMENT", "EXAMINATION"}:
            raise ValueError("Only assignment and examination sources can use this contract.")
        if weight_within_group is not None and weight_within_group > 0 and group.distribution_mode == "EQUAL":
            group.distribution_mode = "CUSTOM"
            group.version += 1
            await self.db.flush()
        source_multiplier = multiplier if group.distribution_mode == "MULTIPLIER" else None
        current_column = (await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == course_id, GradebookColumn.item_type == source_type, GradebookColumn.item_id == item_id,
        ))).scalar_one_or_none()
        effective_weight = (
            current_column.weight_within_group
            if weight_within_group is None and current_column is not None and current_column.weight_within_group is not None and group.distribution_mode == "CUSTOM"
            else weight_within_group
        )
        changed = or_(
            GradebookColumn.group_id.is_distinct_from(group_id),
            GradebookColumn.title.is_distinct_from(title[:150]), GradebookColumn.max_points.is_distinct_from(max_points),
            GradebookColumn.is_active.is_(False), GradebookColumn.multiplier.is_distinct_from(source_multiplier),
            GradebookColumn.weight_within_group.is_distinct_from(effective_weight),
        )
        structure_changed = (
            current_column is None or current_column.group_id != group_id or current_column.title != title[:150]
            or Decimal(str(current_column.max_points)) != max_points or not current_column.is_active
            or current_column.multiplier != source_multiplier
            or current_column.weight_within_group != effective_weight
        )
        stmt = pg_insert(GradebookColumn).values(
            course_id=course_id, group_id=group_id, item_type=source_type, item_id=item_id, title=title[:150],
            max_points=max_points, weight_within_group=effective_weight, multiplier=source_multiplier, is_muted=False, is_active=True, version=1,
        )
        set_values = {
            "group_id": stmt.excluded.group_id,
            "title": stmt.excluded.title,
            "max_points": stmt.excluded.max_points,
            "weight_within_group": stmt.excluded.weight_within_group,
            "multiplier": stmt.excluded.multiplier,
            "is_active": True,
            "version": GradebookColumn.version + 1,
        }
        stmt = stmt.on_conflict_do_update(
            index_elements=[GradebookColumn.course_id, GradebookColumn.item_type, GradebookColumn.item_id],
            index_where=text("item_id IS NOT NULL AND item_type IN ('ASSIGNMENT', 'EXAMINATION')"),
            set_=set_values,
            where=changed,
        ).returning(GradebookColumn)
        result = await self.db.execute(stmt.execution_options(populate_existing=True))
        column = result.scalar_one_or_none()
        if column is None:
            existing_result = await self.db.execute(select(GradebookColumn).where(
                GradebookColumn.course_id == course_id,
                GradebookColumn.item_type == source_type,
                GradebookColumn.item_id == item_id,
            ))
            column = existing_result.scalar_one_or_none()
            if column is None:
                raise ValueError("Failed to register or load gradebook source column.")
        if structure_changed:
            bump = pg_insert(CourseGradebookVersion).values(course_id=course_id, structure_version=2)
            bump = bump.on_conflict_do_update(
                index_elements=[CourseGradebookVersion.course_id],
                set_={"structure_version": CourseGradebookVersion.structure_version + 1},
            )
            await self.db.execute(bump)
            finals_result = await self.db.execute(
                select(CourseFinalGrade).where(CourseFinalGrade.course_id == course_id)
            )
            for final in finals_result.scalars().all():
                final.is_provisional = True
        await self.db.flush()
        return column

    async def deactivate_source_columns(
        self, *, course_id: uuid.UUID, item_type: str, item_ids: list[uuid.UUID]
    ) -> None:
        """Deactivate obsolete source columns (e.g. removed milestones or mode switch)."""
        if not item_ids:
            return
        await self._assert_unlocked(course_id)
        source_type = item_type.upper()
        cols = (
            await self.db.execute(
                select(GradebookColumn).where(
                    GradebookColumn.course_id == course_id,
                    GradebookColumn.item_type == source_type,
                    GradebookColumn.item_id.in_(item_ids),
                    GradebookColumn.is_active.is_(True),
                )
            )
        ).scalars().all()
        if not cols:
            return
        for col in cols:
            col.is_active = False
            col.version += 1
        bump = pg_insert(CourseGradebookVersion).values(course_id=course_id, structure_version=2)
        bump = bump.on_conflict_do_update(
            index_elements=[CourseGradebookVersion.course_id],
            set_={"structure_version": CourseGradebookVersion.structure_version + 1},
        )
        await self.db.execute(bump)
        await self.db.flush()

    async def upsert_published_score(
        self, *, course_id: uuid.UUID, column_id: uuid.UUID, user_id: uuid.UUID,
        score: Decimal, actor_id: uuid.UUID | None = None, reason: str | None = None,
        source_type: str = "SYSTEM", source_ref: uuid.UUID | None = None,
        late_penalty_applied: Decimal = Decimal("0"),
    ) -> Grade:
        """Idempotently synchronize a published official score into the canonical grade row."""
        await self._assert_unlocked(course_id)
        column = await self.db.get(GradebookColumn, column_id)
        if column is None or column.course_id != course_id:
            raise ValueError("Grade column does not belong to the requested course.")
        if score < 0 or score > Decimal(str(column.max_points)):
            raise ValueError("Published score is outside the column range.")
        if source_type not in {"SYSTEM", "MANUAL", "IMPORT", "EXCEL", "CSV", "SPEEDGRADER"}:
            raise ValueError("A new official grade must have an explicit source type.")
        resolved_source_ref = source_ref if source_ref is not None else (column.item_id if source_type == "SYSTEM" else None)
        result = await self.db.execute(select(Grade).where(
            Grade.column_id == column_id, Grade.user_id == user_id,
        ).with_for_update())
        grade = result.scalar_one_or_none()
        if grade is None:
            grade = Grade(column_id=column_id, user_id=user_id, official_score=score,
                          graded_by=actor_id, graded_at=datetime.now(timezone.utc), version=1,
                          source_type=source_type, source_ref=resolved_source_ref,
                          late_penalty_applied=late_penalty_applied)
            self.db.add(grade)
            await self.db.flush()
            self.db.add(GradeAuditLog(
                actor_id=actor_id, course_id=course_id, student_id=user_id,
                column_id=column_id, grade_id=grade.id, action_type="SOURCE_SCORE_PUBLISHED",
                entity_name="Grade", entity_id=grade.id, old_score=None, new_score=score,
                reason=reason, new_values={"source": column.item_type, "version": 1},
            ))
            changed = True
        elif (grade.official_score is None or Decimal(str(grade.official_score)) != score
              or grade.source_type != source_type or grade.source_ref != resolved_source_ref
              or Decimal(str(grade.late_penalty_applied or 0)) != late_penalty_applied):
            old_score = grade.official_score
            grade.official_score = score
            grade.graded_by = actor_id
            grade.graded_at = datetime.now(timezone.utc)
            grade.source_type = source_type
            grade.source_ref = resolved_source_ref
            grade.late_penalty_applied = late_penalty_applied
            grade.version += 1
            await self.db.flush()
            self.db.add(GradeAuditLog(
                actor_id=actor_id, course_id=course_id, student_id=user_id,
                column_id=column_id, grade_id=grade.id, action_type="SOURCE_SCORE_REVISED",
                entity_name="Grade", entity_id=grade.id, old_score=old_score, new_score=score,
                reason=reason, new_values={"source": column.item_type, "version": grade.version},
            ))
            changed = True
        else:
            changed = False
        if changed:
            await self.db.flush()
            final = await self.db.get(CourseFinalGrade, (course_id, user_id))
            if final is not None:
                final.is_provisional = True
            self.db.add(OutboxEvent(
                event_type="gradebook.grade.updated", aggregate_type="Grade",
                aggregate_id=grade.id,
                payload={"course_id": str(course_id), "column_id": str(column_id),
                         "user_id": str(user_id), "official_score": str(score),
                         "version": grade.version, "source": column.item_type},
                status="PENDING",
            ))
            from app.modules.gradebook.services.calculation_service import GradebookCalculationService

            await GradebookCalculationService(self.db).recalculate_student(
                course_id, user_id, triggered_by="SOURCE_SCORE_PUBLISHED"
            )
        await self.db.flush()
        return grade

    async def sync_assignment_grade(
        self, *, course_id: uuid.UUID, assignment_id: uuid.UUID, user_id: uuid.UUID,
        score: Decimal, rubric_scores: dict[str, float], actor_id: uuid.UUID,
        submission_id: uuid.UUID | None = None, late_penalty_applied: Decimal = Decimal("0"),
        feedback: str | None = None,
    ) -> bool:
        """Synchronize Assessment's manual grade to its registered canonical Gradebook column."""
        # Keep the same lock order as grade edits and finalization: advisory lock, then rows.
        await self._assert_unlocked(course_id)
        result = await self.db.execute(select(GradebookColumn).where(
            GradebookColumn.course_id == course_id,
            GradebookColumn.item_type == "ASSIGNMENT",
            GradebookColumn.item_id == assignment_id,
            GradebookColumn.is_active.is_(True),
        ))
        column = result.scalar_one_or_none()
        if column is None:
            return False
        score = min(Decimal(str(column.max_points)), max(Decimal("0"), score))
        lock_result = await self.db.execute(select(CourseGradebookLock).where(
            CourseGradebookLock.course_id == course_id,
        ).with_for_update())
        lock = lock_result.scalar_one_or_none()
        if lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))):
            raise HTTPException(status_code=409, detail={"code": "E-GB-LOCKED", "message": "Sổ điểm đã khóa; không thể ghi điểm bài tập."})
        existing_result = await self.db.execute(select(Grade).where(
            Grade.column_id == column.id, Grade.user_id == user_id,
        ).with_for_update())
        before = existing_result.scalar_one_or_none()
        old_score = before.official_score if before else None
        old_rubric_scores = dict(before.rubric_scores or {}) if before else {}
        grade = await self.upsert_published_score(
            course_id=course_id, column_id=column.id, user_id=user_id,
            score=score, actor_id=actor_id, reason="Instructor manual submission grade",
            source_type="MANUAL", source_ref=submission_id,
            late_penalty_applied=late_penalty_applied,
        )
        if submission_id is not None and grade.submission_id != submission_id:
            grade.submission_id = submission_id
        new_rubric_scores = dict(rubric_scores or {})
        if dict(grade.rubric_scores or {}) != new_rubric_scores:
            score_was_changed = old_score is None or Decimal(str(old_score)) != score
            if not score_was_changed:
                old_version = grade.version
                grade.version += 1
                self.db.add(GradeAuditLog(
                    actor_id=actor_id, course_id=course_id, student_id=user_id,
                    column_id=column.id, grade_id=grade.id,
                    action_type="SOURCE_RUBRIC_UPDATED", entity_name="Grade", entity_id=grade.id,
                    old_score=grade.official_score, new_score=grade.official_score,
                    old_values={"version": old_version, "rubric_scores": old_rubric_scores},
                    new_values={"version": grade.version, "rubric_scores": new_rubric_scores},
                    reason="Instructor manual submission rubric update",
                ))
                final = await self.db.get(CourseFinalGrade, (course_id, user_id))
                if final is not None:
                    final.is_provisional = True
                self.db.add(OutboxEvent(
                    event_type="gradebook.grade.updated", aggregate_type="Grade",
                    aggregate_id=grade.id,
                    payload={"course_id": str(course_id), "column_id": str(column.id),
                             "user_id": str(user_id), "official_score": str(grade.official_score),
                             "version": grade.version, "source": "ASSIGNMENT", "rubric_scores": new_rubric_scores},
                    status="PENDING",
                ))
            grade.rubric_scores = new_rubric_scores
        await self.db.flush()
        return True

    async def get_lock_status(self, course_id: uuid.UUID) -> GradebookLockDTO:
        lock = await self.db.get(CourseGradebookLock, course_id)
        is_locked = bool(lock and (lock.is_locked or (lock.unlock_expires_at is not None and lock.unlock_expires_at <= datetime.now(timezone.utc))))
        return GradebookLockDTO(
            course_id=course_id,
            is_locked=is_locked,
            locked_at=lock.locked_at if is_locked else None,
        )

    async def get_grade_matrix(self, course_id: uuid.UUID) -> CourseGradeMatrixDTO:
        rows = (await self.db.execute(
            select(GradebookColumn, GradebookGroup)
            .join(GradebookGroup, GradebookGroup.id == GradebookColumn.group_id)
            .where(
                GradebookColumn.course_id == course_id,
                GradebookColumn.is_active.is_(True),
                GradebookGroup.is_active.is_(True),
            )
            .order_by(GradebookGroup.group_name, GradebookColumn.title)
        )).all()
        columns = tuple(
            GradeColumnDTO(
                column_id=column.id,
                group_id=group.id,
                group_name=group.group_name,
                weight_percent=int(group.weight_percent),
                is_hurdle=bool(group.is_hurdle),
                hurdle_min_score=None if group.hurdle_min_score is None else Decimal(str(group.hurdle_min_score)),
                title=column.title,
                max_points=Decimal(str(column.max_points)),
            )
            for column, group in rows
        )
        grade_rows = (await self.db.execute(
            select(Grade.column_id, Grade.user_id, Grade.official_score, Grade.rubric_scores)
            .join(GradebookColumn, GradebookColumn.id == Grade.column_id)
            .join(GradebookGroup, GradebookGroup.id == GradebookColumn.group_id)
            .where(
                GradebookColumn.course_id == course_id,
                GradebookColumn.is_active.is_(True),
                GradebookGroup.is_active.is_(True),
            )
        )).all()
        cells = tuple(
            GradeCellDTO(
                column_id=row.column_id,
                user_id=row.user_id,
                official_score=None if row.official_score is None else Decimal(str(row.official_score)),
                rubric_scores=row.rubric_scores,
            )
            for row in grade_rows
        )
        students = await CoursePublicService(self.db).list_active_students(course_id)
        version = await self.db.scalar(
            select(func.max(GradeCalculationRun.calculation_version)).where(
                GradeCalculationRun.course_id == course_id,
            )
        )
        return CourseGradeMatrixDTO(course_id, columns, cells, tuple(students), version)

    async def ensure_default_structure(self, course_id: uuid.UUID) -> None:
        """Idempotently initialize 4 standard gradebook categories and default groups."""
        defaults = (
            ("assignments", 1, Decimal("20.00"), "Bài tập"),
            ("attendance", 2, Decimal("10.00"), "Chuyên cần"),
            ("midterm", 3, Decimal("20.00"), "Giữa kỳ"),
            ("final", 4, Decimal("50.00"), "Cuối kỳ"),
        )
        for key, order, weight, group_name in defaults:
            stmt = pg_insert(CourseGradebookCategory).values(
                course_id=course_id, category_key=key, display_order=order,
                weight_percent=weight, is_active=True, version=1,
            ).on_conflict_do_nothing(index_elements=["course_id", "category_key"])
            await self.db.execute(stmt)
            existing_group = await self.db.scalar(
                select(GradebookGroup.id).where(
                    GradebookGroup.course_id == course_id,
                    GradebookGroup.category_scope == key,
                    GradebookGroup.is_active.is_(True),
                ).limit(1)
            )
            if existing_group is None:
                self.db.add(GradebookGroup(
                    course_id=course_id, group_name=group_name, category_scope=key, category_key=key,
                    weight_percent=Decimal("100.00"), distribution_mode="EQUAL", drop_lowest_count=0,
                    is_hurdle=False, hurdle_min_score=None, is_active=True, version=1,
                ))
        await self.db.flush()

    async def read_student_published_grades(
        self, course_id: uuid.UUID, student_id: uuid.UUID
    ) -> list[dict]:
        """Pure read of published grade snapshots for a student."""
        from app.modules.gradebook.services.student_published_grades import fetch_student_published_grades

        return await fetch_student_published_grades(self.db, course_id, student_id)
