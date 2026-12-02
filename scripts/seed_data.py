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

"""Populate repeatable ADLAS demo data for end-to-end UC testing.

The dedicated API-test accounts are intentionally isolated from existing users.
Running this script resets only those three demo account passwords to the values
it prints; it does not delete submissions, users, courses, or application data.
"""

import argparse
import asyncio
import json
import logging
import os
import sys
import uuid

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
for path in (BACKEND_DIR, SCRIPTS_DIR):
    if path not in sys.path:
        sys.path.insert(0, path)

from sqlalchemy import func, select  # noqa: E402

from app.core.database import AsyncSessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.modules.assessment.models import (  # noqa: E402
    Assignment,
    AssignmentSubmission,
    GroupMember,
    IntegrityPledge,
    StudentGroup,
    SubmissionArtifact,
)
from app.modules.assessment.pledge_service import PLEDGE_TERMS, PLEDGE_VERSION  # noqa: E402
from app.modules.course.enums import ContextualRole, EnrollmentStatus  # noqa: E402
from app.modules.course.models import Course, CourseEnrollment  # noqa: E402
from app.modules.examination.models import Question, QuizSubmission  # noqa: E402
from app.modules.identity.repository import IdentityRepository  # noqa: E402
from app.modules.system.models import User  # noqa: E402
from app.modules.gradebook.models import (  # noqa: E402
    Grade,
    GradebookColumn,
    GradebookGroup,
    GradeCalculationRun,
)
from seed_assessment_demo import seed_assessment_demo  # noqa: E402
from seed_comprehensive_demo import seed_comprehensive  # noqa: E402
from seed_course_demo import seed_course_demo  # noqa: E402
from seed_gradebook_golden import seed_gradebook_golden, verify_gradebook_golden  # noqa: E402
from seed_tv3_demo import seed_tv3_demo  # noqa: E402


async def seed_submission_test_accounts() -> None:
    """Create isolated, known-credential accounts with valid course/pledge state."""
    async with AsyncSessionLocal() as db:
        repo = IdentityRepository(db)

        async def ensure_account(email: str, code: str, name: str, password: str, role: str):
            account = await repo.get_by_email(email)
            if account is None:
                account = User(
                    id=uuid.uuid5(uuid.NAMESPACE_URL, f"adlas-demo:{email}"),
                    email=email,
                    user_code=code,
                    full_name=name,
                    password_hash=hash_password(password),
                    system_role=role,
                    is_active=True,
                )
                db.add(account)
                await db.flush()
            else:
                account.password_hash = hash_password(password)
                account.system_role = role
                account.is_active = True
                account.user_code = account.user_code or code
                account.full_name = name
                db.add(account)
            return account

        student = await ensure_account(
            "upload.tester@adlas.edu.vn", "SVTEST001", "Sinh viên kiểm thử nộp bài",
            "UploadTest123!", "USER",
        )
        reviewer = await ensure_account(
            "reviewer.tester@adlas.edu.vn", "GVTEST001", "Giảng viên kiểm thử bài nộp",
            "ReviewTest123!", "TEACHER",
        )
        await ensure_account(
            "admin.tester@adlas.edu.vn", "ADMTEST01", "Quản trị viên kiểm thử API",
            "AdminTest123!", "ADMIN",
        )

        course = (
            await db.execute(
                select(Course).where(
                    Course.id == uuid.UUID("b2222222-2222-2222-2222-222222222222")
                )
            )
        ).scalar_one_or_none()
        assignment_id = uuid.UUID("a2222222-2222-2222-2222-222222222222")
        if course is None:
            raise RuntimeError("IT3080 demo course is missing; comprehensive seed did not complete.")

        for account, role in (
            (student, ContextualRole.STUDENT.value),
            (reviewer, ContextualRole.INSTRUCTOR.value),
        ):
            enrollment = (
                await db.execute(
                    select(CourseEnrollment).where(
                        CourseEnrollment.course_id == course.id,
                        CourseEnrollment.user_id == account.id,
                    )
                )
            ).scalar_one_or_none()
            if enrollment is None:
                db.add(CourseEnrollment(
                    course_id=course.id,
                    user_id=account.id,
                    contextual_role=role,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                ))
            else:
                enrollment.contextual_role = role
                enrollment.enrollment_status = EnrollmentStatus.ACTIVE.value

        groups = (
            await db.execute(
                select(StudentGroup).where(StudentGroup.assignment_id == assignment_id)
            )
        ).scalars().all()
        group_membership = None
        if groups:
            group_membership = (
                await db.execute(
                    select(GroupMember).where(
                        GroupMember.student_id == student.id,
                        GroupMember.group_id.in_([group.id for group in groups]),
                    )
                )
            ).scalar_one_or_none()
            if group_membership is None:
                db.add(GroupMember(group_id=groups[0].id, student_id=student.id, role="MEMBER"))

        pledge = (
            await db.execute(
                select(IntegrityPledge)
                .where(
                    IntegrityPledge.assignment_id == assignment_id,
                    IntegrityPledge.user_id == student.id,
                )
                .order_by(IntegrityPledge.signed_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if pledge is None:
            pledge = IntegrityPledge(
                id=uuid.uuid4(),
                assignment_id=assignment_id,
                user_id=student.id,
                pledge_version=PLEDGE_VERSION,
                ai_policy_level="YELLOW",
                self_contribution_pct=100,
                ai_disclosure_snapshot={
                    "tools_used": [],
                    "usage_description": "Bài làm do sinh viên tự thực hiện, không sử dụng công cụ AI tạo sinh.",
                    "terms": [term.code for term in PLEDGE_TERMS],
                },
                user_agent="ADLAS deterministic demo seed",
            )
            db.add(pledge)

        await db.commit()
        print("Dedicated API test accounts are ready on the IT3080 demo course.")
        print("  Student : upload.tester@adlas.edu.vn / UploadTest123!")
        print("  Reviewer: reviewer.tester@adlas.edu.vn / ReviewTest123!")
        print("  Admin   : admin.tester@adlas.edu.vn / AdminTest123!")
        print(f"  Assignment: {assignment_id}")


VOLUME_NAMESPACE = uuid.UUID("563e7b7b-2a78-4b6c-8caf-7bb438cb7a0e")
VOLUME_COURSE_ID = uuid.UUID("b2222222-2222-2222-2222-222222222222")


async def seed_volume_students(count: int) -> None:
    """Add deterministic pagination users without generating fake academic content."""
    if not 1 <= count <= 500:
        raise ValueError("--students phải nằm trong khoảng 1..500 cho profile volume.")
    async with AsyncSessionLocal() as db:
        course = await db.get(Course, VOLUME_COURSE_ID)
        if course is None:
            raise RuntimeError("IT3080 demo course is missing; run golden/demo seed first.")
        for index in range(1, count + 1):
            email = f"volume.student.{index:04d}@adlas.edu.vn"
            user = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
            if user is None:
                user = User(
                    id=uuid.uuid5(VOLUME_NAMESPACE, email),
                    email=email,
                    user_code=f"SVVOL{index:04d}",
                    full_name=f"Sinh viên volume {index:04d}",
                    password_hash=hash_password("VolumeStudent123!"),
                    system_role="USER",
                    is_active=True,
                )
                db.add(user)
                await db.flush()
            enrollment = (await db.execute(select(CourseEnrollment).where(
                CourseEnrollment.course_id == course.id,
                CourseEnrollment.user_id == user.id,
            ))).scalar_one_or_none()
            if enrollment is None:
                db.add(CourseEnrollment(
                    course_id=course.id,
                    user_id=user.id,
                    contextual_role=ContextualRole.STUDENT.value,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                ))
        await db.commit()


async def seed_counts() -> dict[str, int]:
    models = {
        "users": User,
        "courses": Course,
        "assignments": Assignment,
        "submissions": AssignmentSubmission,
        "artifacts": SubmissionArtifact,
        "questions": Question,
        "quiz_submissions": QuizSubmission,
        "gradebook_groups": GradebookGroup,
        "gradebook_columns": GradebookColumn,
        "grade_rows": Grade,
        "calculation_runs": GradeCalculationRun,
    }
    async with AsyncSessionLocal() as db:
        result: dict[str, int] = {}
        for key, model in models.items():
            result[key] = int((await db.execute(select(func.count()).select_from(model))).scalar_one())
        return result


async def verify_seed(profile: str = "demo") -> dict[str, int]:
    counts = await seed_counts()
    async with AsyncSessionLocal() as db:
        required_emails = ["teacher1@adlas.edu.vn", *(f"student{i}@adlas.edu.vn" for i in range(1, 9))]
        existing = set((await db.execute(select(User.email).where(User.email.in_(required_emails)))).scalars())
        missing = sorted(set(required_emails) - existing)
        course_codes = set((await db.execute(select(Course.course_code).where(
            Course.course_code.in_(["IT4409", "IT3080"])
        ))).scalars())
        if missing or course_codes != {"IT4409", "IT3080"}:
            raise RuntimeError(f"Seed verification failed: missing_users={missing}, courses={sorted(course_codes)}")
        if profile in {"demo", "volume"} and counts["submissions"] == 0:
            raise RuntimeError("Demo verification failed: expected at least one assignment submission.")
    await verify_gradebook_golden()
    return counts


async def seed_database(profile: str = "demo", students: int = 40, verify: bool = True) -> None:
    print(f"Seeding ADLAS profile={profile} (idempotent; no existing records are deleted)...")
    await seed_course_demo()
    await seed_comprehensive()
    await seed_gradebook_golden()
    if profile in {"demo", "volume"}:
        await seed_tv3_demo()
        await seed_assessment_demo()
        await seed_submission_test_accounts()
    if profile == "volume":
        await seed_volume_students(students)
    if verify:
        print(json.dumps(await verify_seed(profile), indent=2, sort_keys=True))
    print("Seed completed.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed ADLAS fixtures for requirement and grade testing.")
    parser.add_argument("--profile", choices=("golden", "demo", "volume", "verify"), default="demo")
    parser.add_argument("--students", type=int, default=40, help="Volume profile only; extra enrolled users (1..500).")
    parser.add_argument("--no-verify", action="store_true", help="Skip final count and core-fixture checks.")
    return parser.parse_args()


if __name__ == "__main__":
    logging.disable(logging.INFO)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine.Engine").setLevel(logging.WARNING)
    args = parse_args()
    if args.profile == "verify":
        print(json.dumps(asyncio.run(verify_seed()), indent=2, sort_keys=True))
    else:
        asyncio.run(seed_database(args.profile, args.students, not args.no_verify))
