# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Create the small, deterministic Gradebook oracle course from JSON fixtures."""

import json
from datetime import date, datetime, timezone
from decimal import Decimal
import os
import uuid

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.modules.assessment import models as _assessment_models  # noqa: F401
from app.modules.examination import models as _examination_models  # noqa: F401
from app.modules.identity.repository import IdentityRepository
from app.modules.course.enums import ContextualRole, EnrollmentStatus
from app.modules.course.models import Course, CourseEnrollment
from app.modules.gradebook.models import (
    CourseGradebookVersion,
    Grade,
    GradebookColumn,
    GradebookGroup,
    CourseGradebookCategory,
)
from app.modules.gradebook.service import GradebookService
from app.modules.system.models import User

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIXTURE_PATH = os.path.join(REPO_ROOT, "scripts", "expected", "grade_calculation_cases.json")
SEED_NAMESPACE = uuid.UUID("07b65873-8638-463e-a434-d72755e6a733")
ANCHOR = datetime(2026, 11, 29, 8, 0, tzinfo=timezone.utc)

COLUMN_DEFS = {
    "attendance_1": ("attendance", "Chuyên cần lần 1", None, None),
    "attendance_2": ("attendance", "Chuyên cần lần 2", None, None),
    "assignment_1": ("assignments", "Bài tập cá nhân", 40, None),
    "project_m1": ("assignments", "Đồ án - Mốc 1", 12, None),
    "project_m2": ("assignments", "Đồ án - Mốc 2", 18, None),
    "project_m3": ("assignments", "Đồ án - Mốc 3", 30, None),
    "quiz_1": ("midterm", "Quiz tuần 1", None, 1),
    "midterm_exam": ("midterm", "Giữa kỳ", None, 2),
    "final_exam": ("final", "Cuối kỳ", None, None),
}


def _id(key: str) -> uuid.UUID:
    return uuid.uuid5(SEED_NAMESPACE, key)


async def verify_gradebook_golden() -> dict[str, int | str]:
    """Compare persisted API calculation output with the independent JSON oracle."""
    with open(FIXTURE_PATH, encoding="utf-8") as fixture_file:
        fixture = json.load(fixture_file)
    async with AsyncSessionLocal() as db:
        course = (await db.execute(
            select(Course).where(Course.course_code == fixture["course_code"])
        )).scalar_one_or_none()
        if course is None:
            raise AssertionError("Golden Gradebook course is missing; run --profile golden first.")
        instructor = (await db.execute(
            select(User).where(User.email == "teacher1@adlas.edu.vn")
        )).scalar_one()
        service = GradebookService(db)
        for case in fixture["students"]:
            student = (await db.execute(
                select(User).where(User.email == case["email"])
            )).scalar_one()
            breakdown = await service.get_breakdown(course.id, student.id, instructor)
            expected = case["expected"]
            actual = {
                "total_score_10": str(breakdown.total_score_10),
                "letter_grade": breakdown.letter_grade,
                "is_provisional": breakdown.is_provisional,
                "hurdle_status": "FAILED" if breakdown.hurdle_failed else "PASSED",
            }
            if actual != expected:
                raise AssertionError(
                    f"Golden grade mismatch for {student.email}: expected={expected}, actual={actual}"
                )
            if not breakdown.calculation_is_current or not breakdown.calculation_run_id:
                raise AssertionError(f"Missing current calculation evidence for {student.email}")
        return {"course": fixture["course_code"], "students": len(fixture["students"]), "columns": len(COLUMN_DEFS)}


async def seed_gradebook_golden(*, verify: bool = True) -> dict[str, int | str]:
    with open(FIXTURE_PATH, encoding="utf-8") as fixture_file:
        fixture = json.load(fixture_file)

    async with AsyncSessionLocal() as db:
        instructor = (await db.execute(
            select(User).where(User.email == "teacher1@adlas.edu.vn")
        )).scalar_one()
        course_id = _id("course")
        course = await db.get(Course, course_id)
        if course is None:
            course = Course(
                id=course_id,
                course_code=fixture["course_code"],
                section_code="01",
                name="Gradebook golden: cấu trúc điểm và bằng chứng tính",
                semester="2026-S2",
                credits=3,
                start_date=date(2026, 9, 1),
                end_date=date(2027, 1, 31),
                status="PUBLISHED",
                created_by=instructor.id,
            )
            db.add(course)
            await db.flush()

        identity = IdentityRepository(db)
        for number, case in enumerate(fixture["students"], start=1):
            if await identity.get_by_email(case["email"]) is None:
                await identity.create_user(
                    email=case["email"],
                    full_name=f"Demo Student {number}",
                    password_hash=hash_password("StudentPass123!"),
                    user_code=f"SV20260{number:02d}",
                    system_role="USER",
                )

        memberships = [(instructor, ContextualRole.INSTRUCTOR.value)]
        for case in fixture["students"]:
            student = (await db.execute(
                select(User).where(User.email == case["email"])
            )).scalar_one()
            memberships.append((student, ContextualRole.STUDENT.value))
        for user, role in memberships:
            enrollment = (await db.execute(select(CourseEnrollment).where(
                CourseEnrollment.course_id == course_id,
                CourseEnrollment.user_id == user.id,
            ))).scalar_one_or_none()
            if enrollment is None:
                db.add(CourseEnrollment(
                    course_id=course_id,
                    user_id=user.id,
                    contextual_role=role,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                ))
            else:
                enrollment.contextual_role = role
                enrollment.enrollment_status = EnrollmentStatus.ACTIVE.value

        groups: dict[str, GradebookGroup] = {}
        for key, config in fixture["groups"].items():
            group_id = _id(f"group:{key}")
            group = await db.get(GradebookGroup, group_id)
            if group is None:
                group = GradebookGroup(id=group_id, course_id=course_id, group_name=key)
                db.add(group)
            group.group_name = key
            group.category_scope = key
            group.category_key = key
            category = await db.get(CourseGradebookCategory, (course_id, key))
            if category is None:
                category = CourseGradebookCategory(
                    course_id=course_id,
                    category_key=key,
                    display_order=("assignments", "attendance", "final", "midterm").index(key) + 1,
                )
                db.add(category)
            category.weight_percent = config["weight_percent"]
            group.weight_percent = 100
            group.distribution_mode = config["distribution_mode"]
            group.drop_lowest_count = config.get("drop_lowest_count", 0)
            group.is_hurdle = config.get("is_hurdle", False)
            group.hurdle_min_score = Decimal(config.get("hurdle_min_score", "4.00"))
            group.is_active = True
            groups[key] = group

        await db.flush()

        columns: dict[str, GradebookColumn] = {}
        for key, (group_key, title, custom_weight, multiplier) in COLUMN_DEFS.items():
            column_id = _id(f"column:{key}")
            column = await db.get(GradebookColumn, column_id)
            if column is None:
                column = GradebookColumn(id=column_id, course_id=course_id, group_id=groups[group_key].id, item_type="MANUAL", title=title)
                db.add(column)
            column.course_id = course_id
            column.group_id = groups[group_key].id
            column.item_type = "MANUAL"
            column.item_id = None
            column.title = title
            column.max_points = Decimal("10.00")
            column.weight_within_group = None if custom_weight is None else Decimal(str(custom_weight))
            column.multiplier = None if multiplier is None else Decimal(str(multiplier))
            column.is_active = True
            columns[key] = column

        await db.flush()

        version = await db.get(CourseGradebookVersion, course_id)
        if version is None:
            db.add(CourseGradebookVersion(course_id=course_id, structure_version=1))

        student_rows: list[tuple[User, dict, dict]] = []
        for case in fixture["students"]:
            student = (await db.execute(
                select(User).where(User.email == case["email"])
            )).scalar_one()
            student_rows.append((student, case.get("scores", {}), case["expected"]))
            for column_key, column in columns.items():
                score_text = case.get("scores", {}).get(column_key)
                grade_id = _id(f"grade:{student.id}:{column_key}")
                grade = await db.get(Grade, grade_id)
                if grade is None:
                    grade = Grade(id=grade_id, column_id=column.id, user_id=student.id)
                    db.add(grade)
                grade.column_id = column.id
                grade.user_id = student.id
                grade.official_score = None if score_text is None else Decimal(score_text)
                grade.proposed_ai_score = None
                grade.rubric_scores = None
                grade.graded_by = instructor.id if score_text is not None else None
                grade.graded_at = ANCHOR if score_text is not None else None
                grade.version = 1

        await db.commit()

    service = GradebookService(AsyncSessionLocal())
    try:
        needs_calculation = False
        for student, _, _ in student_rows:
            breakdown = await service.get_breakdown(course_id, student.id, instructor)
            needs_calculation = needs_calculation or not breakdown.calculation_is_current
        if needs_calculation:
            await service.recalculate(course_id, instructor)
        for student, _, expected in student_rows:
            breakdown = await service.get_breakdown(course_id, student.id, instructor)
            actual = {
                "total_score_10": str(breakdown.total_score_10),
                "letter_grade": breakdown.letter_grade,
                "is_provisional": breakdown.is_provisional,
                "hurdle_status": "FAILED" if breakdown.hurdle_failed else "PASSED",
            }
            if verify and actual != expected:
                raise AssertionError(
                    f"Golden grade mismatch for {student.email}: expected={expected}, actual={actual}"
                )
            if not breakdown.calculation_is_current or not breakdown.calculation_run_id:
                raise AssertionError(f"Missing current calculation evidence for {student.email}")
        return {"course": fixture["course_code"], "students": len(student_rows), "columns": len(COLUMN_DEFS)}
    finally:
        await service.db.close()
