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

"""
Comprehensive idempotent seed script for testing all TV3 & system scenarios:
- 2 Teachers (system_role='TEACHER') + 8 Students (SV2026001..SV2026008)
- Course IT4409: 4 Project Topics proposed, 2 existing groups (with Leaders), 4 orphan students,
  3 Quizzes (Strict Mode, Open Quiz, Draft), diverse Questions (Single, Multi 5-opt, Essay)
- Course IT3080 (Join Code: NET308): Group Assignment with NO topics proposed yet, 1 individual Quiz,
  and students 6-8 NOT yet enrolled so Join Code flow can be tested directly.
"""

import asyncio
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import os
import sys
import uuid

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.modules.assessment.models import (
    Assignment,
    GroupMember,
    ProjectTopic,
    StudentGroup,
)
from app.modules.course.enums import BloomLevel, ContextualRole, CourseStatus, EnrollmentStatus
from app.modules.course.models import Course, CourseEnrollment, LearningObjective
from app.modules.examination.enums import GradeReleasePolicy, QuizStatus, SecurityMode
from app.modules.examination.models import Question, QuestionBank, QuestionFolder, Quiz, QuizQuestion
from app.modules.identity.repository import IdentityRepository

IT4409_GROUP_ASN_ID = uuid.UUID("a1111111-1111-1111-1111-111111111111")
IT3080_COURSE_ID = uuid.UUID("b2222222-2222-2222-2222-222222222222")
IT3080_GROUP_ASN_ID = uuid.UUID("a2222222-2222-2222-2222-222222222222")
IT4409_QUIZ2_ID = uuid.UUID("c4444444-4444-4444-4444-444444444444")
IT4409_QUIZ3_ID = uuid.UUID("c5555555-5555-5555-5555-555555555555")
IT3080_QUIZ1_ID = uuid.UUID("c6666666-6666-6666-6666-666666666666")


async def seed_comprehensive() -> None:
    async with AsyncSessionLocal() as db:
        id_repo = IdentityRepository(db)
        now = datetime.now(timezone.utc)

        async def ensure_user(email: str, code: str, full_name: str, password: str, role: str):
            existing = await id_repo.get_by_email(email)
            if existing is not None:
                if existing.system_role != role and role in ("TEACHER", "ADMIN"):
                    existing.system_role = role
                    db.add(existing)
                return existing
            return await id_repo.create_user(
                email=email,
                user_code=code,
                full_name=full_name,
                password_hash=hash_password(password),
                system_role=role,
            )

        teacher1 = await ensure_user("teacher1@adlas.edu.vn", "GV202601", "TS. Nguyen Minh Tuan", "TeacherPass123!", "TEACHER")
        teacher2 = await ensure_user("teacher2@adlas.edu.vn", "GV202602", "ThS. Tran Thu Ha", "TeacherPass123!", "TEACHER")

        student_profiles = [
            ("student1@adlas.edu.vn", "SV2026001", "Le Hoang Nam"),
            ("student2@adlas.edu.vn", "SV2026002", "Pham Thi Mai"),
            ("student3@adlas.edu.vn", "SV2026003", "Tran Quoc Bao"),
            ("student4@adlas.edu.vn", "SV2026004", "Nguyen Ngoc Linh"),
            ("student5@adlas.edu.vn", "SV2026005", "Vo Minh Khoa"),
            ("student6@adlas.edu.vn", "SV2026006", "Dang Thuy Trang"),
            ("student7@adlas.edu.vn", "SV2026007", "Bui Duc Anh"),
            ("student8@adlas.edu.vn", "SV2026008", "Hoang Gia Huy"),
        ]
        students = []
        for email, code, name in student_profiles:
            students.append(await ensure_user(email, code, name, "StudentPass123!", "USER"))

        await db.flush()

        # ------------------------------------------------------------------
        # 1. Course IT4409 (Rich Topics, Groups, Quizzes, Question Bank)
        # ------------------------------------------------------------------
        it4409 = (
            await db.execute(
                select(Course).where(Course.course_code == "IT4409", Course.is_template.is_(False)).limit(1)
            )
        ).scalar_one_or_none()

        if it4409:
            for stu in students:
                enr = (
                    await db.execute(
                        select(CourseEnrollment).where(
                            CourseEnrollment.course_id == it4409.id,
                            CourseEnrollment.user_id == stu.id,
                        )
                    )
                ).scalar_one_or_none()
                if not enr:
                    db.add(
                        CourseEnrollment(
                            course_id=it4409.id,
                            user_id=stu.id,
                            contextual_role=ContextualRole.STUDENT.value,
                            enrollment_status=EnrollmentStatus.ACTIVE.value,
                        )
                    )

            # Ensure IT4409 group assignment exists
            asn1 = (await db.execute(select(Assignment).where(Assignment.id == IT4409_GROUP_ASN_ID))).scalar_one_or_none()
            if not asn1:
                asn1 = Assignment(
                    id=IT4409_GROUP_ASN_ID,
                    course_id=it4409.id,
                    title="Do an Giua ky: Xay dung Ung dung Web Full-Stack",
                    instructions="<p>Thanh lap nhom tu 2 den 4 thanh vien, dang ky de tai va nop ma nguon kem bao cao.</p>",
                    is_group_assignment=True,
                    assignment_type="PROJECT",
                    group_min_size=2,
                    group_max_size=4,
                    due_date=now + timedelta(days=14),
                    until_date=now + timedelta(days=17),
                    is_published=True,
                    max_points=Decimal("10.00"),
                    created_by=teacher1.id,
                )
                db.add(asn1)
                await db.flush()

            # Ensure 4 Topics for IT4409
            topics_data = [
                ("TP-01", "He thong Quan ly Hoc tap & Khao thi Thich ung", "Xay dung nen tang thi truc tuyen ho tro chong gian lan va luu bai tu dong.", 2),
                ("TP-02", "Cong Thuong mai Dien tu Da kenh Microservices", "Thiet ke kien truc microservices voi API Gateway, RabbitMQ va PostgreSQL.", 2),
                ("TP-03", "Nen tang Phan tich Du lieu Hoc vu Thoi gian thuc", "Truc quan hoa tien do hoc tap sinh vien va canh bao som nguy co.", 2),
                ("TP-04", "He thong Dat lich & Quan ly Phong may Thuc hanh", "Quan ly tai nguyen phong lab, check-in QR va bao cao tan suat su dung.", 1),
            ]
            created_topics = []
            for tcode, ttitle, tdesc, tmax in topics_data:
                t_obj = (
                    await db.execute(
                        select(ProjectTopic).where(
                            ProjectTopic.assignment_id == asn1.id,
                            ProjectTopic.topic_code == tcode,
                        )
                    )
                ).scalar_one_or_none()
                if not t_obj:
                    t_obj = ProjectTopic(
                        id=uuid.uuid4(),
                        assignment_id=asn1.id,
                        topic_code=tcode,
                        title=ttitle,
                        description=tdesc,
                        max_groups=tmax,
                        current_groups_count=0,
                        is_active=True,
                    )
                    db.add(t_obj)
                    await db.flush()
                created_topics.append(t_obj)

            # Clean old OLP label on existing group if present, and ensure 2 groups (leaving students 5..8 orphan)
            existing_groups = (
                await db.execute(select(StudentGroup).where(StudentGroup.assignment_id == asn1.id))
            ).scalars().all()
            for g in existing_groups:
                if "OLP" in (g.group_name or ""):
                    g.group_name = "Nhom 01 - Kien truc Web"
                    db.add(g)

            if len(existing_groups) < 2:
                if len(existing_groups) == 0:
                    g1 = StudentGroup(
                        id=uuid.uuid4(),
                        assignment_id=asn1.id,
                        topic_id=created_topics[0].id,
                        group_name="Nhom 01 - Kien truc Web",
                        leader_student_id=students[0].id,
                        join_code="GRP001",
                        is_finalized=False,
                    )
                    db.add(g1)
                    await db.flush()
                    db.add(GroupMember(group_id=g1.id, student_id=students[0].id, role="LEADER"))
                    db.add(GroupMember(group_id=g1.id, student_id=students[1].id, role="MEMBER"))
                    created_topics[0].current_groups_count = max(1, created_topics[0].current_groups_count)

                g2 = (
                    await db.execute(
                        select(StudentGroup).where(
                            StudentGroup.assignment_id == asn1.id,
                            StudentGroup.join_code == "GRP002",
                        )
                    )
                ).scalar_one_or_none()
                if not g2:
                    g2 = StudentGroup(
                        id=uuid.uuid4(),
                        assignment_id=asn1.id,
                        topic_id=created_topics[1].id,
                        group_name="Nhom 02 - Microservices",
                        leader_student_id=students[2].id,
                        join_code="GRP002",
                        is_finalized=False,
                    )
                    db.add(g2)
                    await db.flush()
                    db.add(GroupMember(group_id=g2.id, student_id=students[2].id, role="LEADER"))
                    db.add(GroupMember(group_id=g2.id, student_id=students[3].id, role="MEMBER"))
                    created_topics[1].current_groups_count = max(1, created_topics[1].current_groups_count)

            # Ensure Question Bank has diverse question types (Single, Multi 5-opt, Essay)
            bank = (await db.execute(select(QuestionBank).where(QuestionBank.course_id == it4409.id))).scalar_one_or_none()
            if bank:
                folder = (await db.execute(select(QuestionFolder).where(QuestionFolder.course_id == it4409.id).limit(1))).scalar_one_or_none()
                extra_qs = [
                    (
                        "Nhung giao thuc va chuan nao sau day thuong dung trong API hien dai? (Chon nhieu dap an)",
                        "MULTI_SELECT",
                        "medium",
                        "APPLY",
                        [
                            {"key": "A", "text": "REST over HTTP/HTTPS", "is_correct": True},
                            {"key": "B", "text": "GraphQL", "is_correct": True},
                            {"key": "C", "text": "gRPC", "is_correct": True},
                            {"key": "D", "text": "FTP Binary Only", "is_correct": False},
                            {"key": "E", "text": "Telnet Plaintext", "is_correct": False},
                        ],
                        "REST, GraphQL va gRPC la 3 chuan API pho bien nhat hien nay.",
                    ),
                    (
                        "Trinh bay su khac biet giua Horizontal Scaling va Vertical Scaling trong he thong Web chiu tai cao.",
                        "ESSAY",
                        "hard",
                        "ANALYZE",
                        [],
                        "Can neu duoc: Vertical (tang CPU/RAM 1 node, gioi han phan cung) vs Horizontal (them nhieu node, can Load Balancer & Stateless).",
                    ),
                ]
                for q_text, q_type, diff, bloom, opts, exp in extra_qs:
                    exists_q = (
                        await db.execute(
                            select(Question).where(Question.bank_id == bank.id, Question.question_text == q_text)
                        )
                    ).scalar_one_or_none()
                    if not exists_q:
                        db.add(
                            Question(
                                bank_id=bank.id,
                                folder_id=folder.id if folder else None,
                                bloom_level=bloom,
                                difficulty=diff,
                                source_ref="Comprehensive Seed",
                                question_text=q_text,
                                question_type=q_type,
                                default_points=Decimal("2.00" if q_type == "ESSAY" else "1.00"),
                                options=opts,
                                explanation=exp,
                                is_active=True,
                                created_at=now,
                                updated_at=now,
                            )
                        )
                await db.flush()

                # Add 2nd & 3rd Quiz in IT4409
                all_qs = (await db.execute(select(Question).where(Question.bank_id == bank.id))).scalars().all()
                if not (await db.execute(select(Quiz).where(Quiz.id == IT4409_QUIZ2_ID))).scalar_one_or_none():
                    q2 = Quiz(
                        id=IT4409_QUIZ2_ID,
                        course_id=it4409.id,
                        title="Kiem tra Nhanh 15 Phut: REST API & Bao mat",
                        time_limit_mins=15,
                        max_attempts=3,
                        status=QuizStatus.PUBLISHED,
                        security_mode=SecurityMode.PRACTICE,
                        grade_release_policy=GradeReleasePolicy.IMMEDIATE,
                        is_ai_locked=False,
                        shuffle_questions=True,
                        shuffle_options=True,
                        snapshot_mode=True,
                        strict_mode_enabled=False,
                        max_strikes=3,
                        available_from=now - timedelta(days=2),
                        available_until=now + timedelta(days=30),
                        created_by=teacher1.id,
                    )
                    db.add(q2)
                    await db.flush()
                    for idx, q_item in enumerate(all_qs[:3]):
                        db.add(
                            QuizQuestion(
                                quiz_id=q2.id,
                                question_id=q_item.id,
                                question_order=idx + 1,
                                question_type=q_item.question_type,
                                question_text_snapshot=q_item.question_text,
                                options_snapshot=q_item.options,
                                explanation_snapshot=q_item.explanation,
                                default_points=q_item.default_points,
                            )
                        )

                if not (await db.execute(select(Quiz).where(Quiz.id == IT4409_QUIZ3_ID))).scalar_one_or_none():
                    q3 = Quiz(
                        id=IT4409_QUIZ3_ID,
                        course_id=it4409.id,
                        title="De thi Cuoi ky (Ban nhap - Chua mo)",
                        time_limit_mins=60,
                        max_attempts=1,
                        status=QuizStatus.DRAFT,
                        security_mode=SecurityMode.REMOTE_PROCTORED,
                        grade_release_policy=GradeReleasePolicy.MANUAL,
                        is_ai_locked=True,
                        shuffle_questions=True,
                        shuffle_options=True,
                        snapshot_mode=True,
                        strict_mode_enabled=True,
                        max_strikes=3,
                        available_from=now + timedelta(days=20),
                        available_until=now + timedelta(days=21),
                        created_by=teacher1.id,
                    )
                    db.add(q3)

        # ------------------------------------------------------------------
        # 2. Course IT3080 (Join Code NET308, Group Assignment WITHOUT Topics)
        # ------------------------------------------------------------------
        it3080 = (await db.execute(select(Course).where(Course.id == IT3080_COURSE_ID))).scalar_one_or_none()
        if not it3080:
            it3080 = Course(
                id=IT3080_COURSE_ID,
                course_code="IT3080",
                section_code="N02",
                name="Mang May Tinh & An Toan Thong Tin",
                semester="HK1-2026-2027",
                credits=3,
                start_date=date(2026, 9, 1),
                end_date=date(2026, 12, 30),
                syllabus_text="<p>Hoc phan cung cap kien thuc ve mo hinh OSI, TCP/IP, dinh tuyen va bao mat mang.</p>",
                join_code="NET38A",
                is_enrollment_open=True,
                is_template=False,
                status=CourseStatus.PUBLISHED.value,
                created_by=teacher1.id,
            )
            db.add(it3080)
            await db.flush()

            db.add(
                CourseEnrollment(
                    course_id=it3080.id,
                    user_id=teacher1.id,
                    contextual_role=ContextualRole.INSTRUCTOR.value,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                )
            )
            db.add(
                CourseEnrollment(
                    course_id=it3080.id,
                    user_id=teacher2.id,
                    contextual_role=ContextualRole.INSTRUCTOR.value,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                )
            )
            # Enroll students 1..5, leave students 6..8 unenrolled to test Join Code NET308
            for stu in students[:5]:
                db.add(
                    CourseEnrollment(
                        course_id=it3080.id,
                        user_id=stu.id,
                        contextual_role=ContextualRole.STUDENT.value,
                        enrollment_status=EnrollmentStatus.ACTIVE.value,
                    )
                )
            db.add(
                LearningObjective(
                    course_id=it3080.id,
                    code="LO-1",
                    description="Phan tich kien truc phan tang mang OSI va giao thuc TCP/IP",
                    bloom_level=BloomLevel.ANALYZE.value,
                    order_index=1,
                )
            )

        # Group assignment in IT3080 WITHOUT any topics proposed
        asn2 = (await db.execute(select(Assignment).where(Assignment.id == IT3080_GROUP_ASN_ID))).scalar_one_or_none()
        if not asn2:
            asn2 = Assignment(
                id=IT3080_GROUP_ASN_ID,
                course_id=it3080.id,
                title="Do an: Thiet ke He thong Mang Doanh nghiep (Chua co de tai mau)",
                instructions="<p>Sinh vien lap nhom 2-4 nguoi va tu do chuan bi ke hoach trien khai.</p>",
                is_group_assignment=True,
                assignment_type="PROJECT",
                group_min_size=2,
                group_max_size=4,
                due_date=now + timedelta(days=20),
                until_date=now + timedelta(days=22),
                is_published=True,
                max_points=Decimal("10.00"),
                created_by=teacher1.id,
            )
            db.add(asn2)
            await db.flush()

            g_net = StudentGroup(
                id=uuid.uuid4(),
                assignment_id=asn2.id,
                topic_id=None,
                group_name="Nhom Mang 01",
                leader_student_id=students[0].id,
                join_code="NET001",
                is_finalized=False,
            )
            db.add(g_net)
            await db.flush()
            db.add(GroupMember(group_id=g_net.id, student_id=students[0].id, role="LEADER"))

        # Individual Quiz in IT3080
        if not (await db.execute(select(Quiz).where(Quiz.id == IT3080_QUIZ1_ID))).scalar_one_or_none():
            bank2 = QuestionBank(
                id=uuid.uuid4(),
                course_id=it3080.id,
                category_name="Ngan hang Cau hoi Mang May Tinh",
            )
            db.add(bank2)
            await db.flush()
            q_net = Question(
                bank_id=bank2.id,
                bloom_level="REMEMBER",
                difficulty="easy",
                source_ref="Comprehensive Seed",
                question_text="Giao thuc nao hoat dong o tang Transport (Tang 4) trong mo hinh OSI?",
                question_type="MULTIPLE_CHOICE",
                default_points=Decimal("1.00"),
                options=[
                    {"key": "A", "text": "TCP va UDP", "is_correct": True},
                    {"key": "B", "text": "HTTP va FTP", "is_correct": False},
                    {"key": "C", "text": "IP va ICMP", "is_correct": False},
                    {"key": "D", "text": "Ethernet", "is_correct": False},
                ],
                explanation="TCP va UDP la hai giao thuc chinh o tang Transport.",
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(q_net)
            await db.flush()

            quiz_net = Quiz(
                id=IT3080_QUIZ1_ID,
                course_id=it3080.id,
                title="Bai kiem tra Ca nhan Chuong 1: Mo hinh OSI & TCP/IP",
                time_limit_mins=20,
                max_attempts=2,
                status=QuizStatus.PUBLISHED,
                security_mode=SecurityMode.PRACTICE,
                grade_release_policy=GradeReleasePolicy.IMMEDIATE,
                is_ai_locked=False,
                shuffle_questions=True,
                shuffle_options=True,
                snapshot_mode=True,
                strict_mode_enabled=False,
                max_strikes=3,
                available_from=now - timedelta(days=1),
                available_until=now + timedelta(days=15),
                created_by=teacher1.id,
            )
            db.add(quiz_net)
            await db.flush()
            db.add(
                QuizQuestion(
                    quiz_id=quiz_net.id,
                    question_id=q_net.id,
                    question_order=1,
                    question_type=q_net.question_type,
                    question_text_snapshot=q_net.question_text,
                    options_snapshot=q_net.options,
                    explanation_snapshot=q_net.explanation,
                    default_points=q_net.default_points,
                )
            )

        await db.commit()
        print("Comprehensive demo seed completed successfully!")
        print("  Teachers : teacher1@adlas.edu.vn / TeacherPass123! (GV202601)")
        print("             teacher2@adlas.edu.vn / TeacherPass123! (GV202602)")
        print("  Students : student1..student8@adlas.edu.vn / StudentPass123! (SV2026001..SV2026008)")
        print("  IT3080 Join Code for student6..8: NET38A")


if __name__ == "__main__":
    asyncio.run(seed_comprehensive())
