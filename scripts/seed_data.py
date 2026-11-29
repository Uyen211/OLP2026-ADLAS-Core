# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Populate repeatable ADLAS demo data for end-to-end UC testing.

The dedicated API-test accounts are intentionally isolated from existing users.
Running this script resets only those three demo account passwords to the values
it prints; it does not delete submissions, users, courses, or application data.
"""

import asyncio
import os
import sys
import uuid

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
for path in (BACKEND_DIR, SCRIPTS_DIR):
    if path not in sys.path:
        sys.path.insert(0, path)

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.modules.assessment.models import GroupMember, IntegrityPledge, StudentGroup
from app.modules.assessment.pledge_service import PLEDGE_TERMS, PLEDGE_VERSION
from app.modules.course.enums import ContextualRole, EnrollmentStatus
from app.modules.course.models import Course, CourseEnrollment
from app.modules.identity.repository import IdentityRepository
from app.modules.system.models import User
from seed_assessment_demo import seed_assessment_demo
from seed_comprehensive_demo import seed_comprehensive
from seed_course_demo import seed_course_demo
from seed_tv3_demo import seed_tv3_demo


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
        admin = await ensure_account(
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


async def seed_database() -> None:
    print("Seeding ADLAS demo data (idempotent; no existing records are deleted)...")
    await seed_course_demo()
    await seed_comprehensive()
    await seed_tv3_demo()
    await seed_assessment_demo()
    await seed_submission_test_accounts()
    print("Seed completed.")


if __name__ == "__main__":
    asyncio.run(seed_database())
