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
Seed demonstration data for Member 3 (TV3 Realigned):
- Question Folders & Question Banks with categorized difficulty
- Strict-mode Proctored Quiz
- Project Groups, Topics & Peer Review entries
"""

import asyncio
from datetime import datetime, timedelta, timezone
import os
import sys
import uuid
from decimal import Decimal

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import select
from app.core.database import AsyncSessionLocal
from app.modules.course.models import Course
from app.modules.system.models import User
from app.modules.assessment.models import Assignment, StudentGroup, GroupMember, ProjectTopic, PeerReview
from app.modules.examination.models import (
    QuestionBank,
    QuestionFolder,
    Question,
    Quiz,
    QuizQuestion,
)
from app.modules.course.enums import BloomLevel
from app.modules.examination.enums import QuestionType, QuizStatus, SecurityMode, GradeReleasePolicy

ASSIGNMENT_ID = uuid.UUID("a1111111-1111-1111-1111-111111111111")
QUIZ_ID = uuid.UUID("c3333333-3333-3333-3333-333333333333")
FOLDER_CH1_ID = uuid.UUID("f1111111-1111-1111-1111-111111111111")
FOLDER_CH2_ID = uuid.UUID("f2222222-2222-2222-2222-222222222222")


async def seed_tv3_demo() -> None:
    async with AsyncSessionLocal() as db:
        print("Starting TV3 demo seed...")

        # 1. Fetch Course IT4409 and Users
        course = (await db.execute(select(Course).where(Course.course_code == "IT4409").limit(1))).scalar_one_or_none()
        if not course:
            print("Error: Course IT4409 not found. Please run seed_course_demo.py first.")
            return

        teacher = (await db.execute(select(User).where(User.email == "teacher1@adlas.edu.vn"))).scalar_one_or_none()
        student1 = (await db.execute(select(User).where(User.email == "student1@adlas.edu.vn"))).scalar_one_or_none()
        student2 = (await db.execute(select(User).where(User.email == "student2@adlas.edu.vn"))).scalar_one_or_none()

        if not teacher or not student1 or not student2:
            print("Error: Demo users not found.")
            return

        # 2. Seed Question Folders
        folder_ch1 = (await db.execute(select(QuestionFolder).where(QuestionFolder.id == FOLDER_CH1_ID))).scalar_one_or_none()
        if not folder_ch1:
            folder_ch1 = QuestionFolder(
                id=FOLDER_CH1_ID,
                course_id=course.id,
                folder_name="Chương 1 - Khái niệm & Cơ sở Lý thuyết",
                created_by=teacher.id,
            )
            db.add(folder_ch1)

        folder_ch2 = (await db.execute(select(QuestionFolder).where(QuestionFolder.id == FOLDER_CH2_ID))).scalar_one_or_none()
        if not folder_ch2:
            folder_ch2 = QuestionFolder(
                id=FOLDER_CH2_ID,
                course_id=course.id,
                folder_name="Chương 2 - Thiết kế Kiến trúc & Tích hợp AI",
                created_by=teacher.id,
            )
            db.add(folder_ch2)

        await db.flush()

        # 3. Seed Question Bank and Sample Questions
        bank = (await db.execute(select(QuestionBank).where(QuestionBank.course_id == course.id))).scalar_one_or_none()
        if not bank:
            bank = QuestionBank(
                id=uuid.uuid4(),
                course_id=course.id,
                category_name="Ngân hàng Trắc nghiệm Chuẩn IT4409",
            )
            db.add(bank)
            await db.flush()

        # Sample Questions
        sample_questions_data = [
            (
                "Kiến trúc phần mềm nào phù hợp nhất cho việc mở rộng độc lập các dịch vụ vi mô (microservices)?",
                folder_ch1.id,
                "easy",
                BloomLevel.REMEMBER,
                [
                    {"key": "A", "text": "Kiến trúc Nguyên khối (Monolithic)", "is_correct": False},
                    {"key": "B", "text": "Kiến trúc Hướng dịch vụ phân tán (Microservices & Event-Driven)", "is_correct": True},
                    {"key": "C", "text": "Kiến trúc Single-Page App thuần túy", "is_correct": False},
                    {"key": "D", "text": "Kiến trúc Client-Server truyền thống", "is_correct": False},
                ],
            ),
            (
                "Trong hệ thống CBT kiểm tra trực tuyến, cơ chế 2-Tier Autosave có vai trò gì quan trọng nhất?",
                folder_ch2.id,
                "medium",
                BloomLevel.UNDERSTAND,
                [
                    {"key": "A", "text": "Chỉ lưu bài khi người dùng bấm nút Nộp bài", "is_correct": False},
                    {"key": "B", "text": "Lưu tức thì vào IndexedDB cục bộ và đồng bộ server tuần tự với seq_num", "is_correct": True},
                    {"key": "C", "text": "Gửi email thông báo điểm cho giảng viên", "is_correct": False},
                    {"key": "D", "text": "Tự động đảo thứ tự các phương án", "is_correct": False},
                ],
            ),
            (
                "Biên độ giới hạn (clamping) của Hệ số đóng góp cá nhân Fi trong đánh giá chéo Blind Peer Review là bao nhiêu?",
                folder_ch2.id,
                "hard",
                BloomLevel.APPLY,
                [
                    {"key": "A", "text": "Từ 0.00 đến 1.00", "is_correct": False},
                    {"key": "B", "text": "Từ 0.50 đến 1.20", "is_correct": True},
                    {"key": "C", "text": "Từ 0.80 đến 1.50", "is_correct": False},
                    {"key": "D", "text": "Không giới hạn biên độ", "is_correct": False},
                ],
            ),
        ]

        for text, folder_id, diff, bloom, opts in sample_questions_data:
            existing_q = (await db.execute(select(Question).where(Question.question_text == text))).scalar_one_or_none()
            if not existing_q:
                q = Question(
                    bank_id=bank.id,
                    folder_id=folder_id,
                    bloom_level=bloom,
                    difficulty=diff,
                    question_text=text,
                    question_type=QuestionType.MULTIPLE_CHOICE,
                    default_points=Decimal("2.50"),
                    options=opts,
                    explanation="Đáp án chuẩn hóa theo tài liệu kiến trúc ADLAS OLP 2026.",
                    is_active=True,
                )
                db.add(q)

        # 4. Seed Quiz Exam with Strict Proctoring
        now = datetime.now(timezone.utc)
        existing_quiz = (await db.execute(select(Quiz).where(Quiz.id == QUIZ_ID))).scalar_one_or_none()
        if not existing_quiz:
            quiz = Quiz(
                id=QUIZ_ID,
                course_id=course.id,
                title="Kiểm tra Giữa kỳ: Kiến trúc Hệ thống & Phòng thi Giám sát",
                time_limit_mins=45,
                max_attempts=1,
                status=QuizStatus.PUBLISHED,
                security_mode=SecurityMode.REMOTE_PROCTORED,
                grade_release_policy=GradeReleasePolicy.IMMEDIATE,
                is_ai_locked=True,
                passcode=None,
                shuffle_questions=True,
                shuffle_options=True,
                snapshot_mode=True,
                strict_mode_enabled=True,
                max_strikes=3,
                matrix_config=[{"bank_id": str(bank.id), "count": 3}],
                available_from=now - timedelta(days=1),
                available_until=now + timedelta(days=10),
                created_by=teacher.id,
            )
            db.add(quiz)
            await db.flush()

            # Lấy các câu hỏi vừa tạo để snapshot vào QuizQuestion
            all_qs = (await db.execute(select(Question).where(Question.bank_id == bank.id))).scalars().all()
            for idx, q_item in enumerate(all_qs):
                qq = QuizQuestion(
                    quiz_id=quiz.id,
                    question_id=q_item.id,
                    question_order=idx + 1,
                    question_type=q_item.question_type,
                    question_text_snapshot=q_item.question_text,
                    options_snapshot=q_item.options,
                    explanation_snapshot=q_item.explanation,
                    default_points=q_item.default_points,
                )
                db.add(qq)

        # 5. Seed Project Topic, Group & Peer Review in Assignment
        assignment = (await db.execute(select(Assignment).where(Assignment.id == ASSIGNMENT_ID))).scalar_one_or_none()
        if assignment:
            # Topic
            topic = (
                await db.execute(
                    select(ProjectTopic)
                    .where(ProjectTopic.assignment_id == assignment.id)
                    .order_by(ProjectTopic.topic_code.asc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            if not topic:
                topic = ProjectTopic(
                    id=uuid.uuid4(),
                    assignment_id=assignment.id,
                    topic_code="TP-01",
                    title="Đề tài 01: Hệ thống Đánh giá năng lực sinh viên thông minh ADLAS",
                    description="Xây dựng nền tảng đánh giá học tập bảo mật và phân tích năng lực tự động.",
                    max_groups=5,
                    current_groups_count=1,
                    is_active=True,
                )
                db.add(topic)
                await db.flush()

            # Group
            group = (
                await db.execute(
                    select(StudentGroup)
                    .where(StudentGroup.assignment_id == assignment.id)
                    .order_by(StudentGroup.group_name.asc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            if not group:
                group = StudentGroup(
                    id=uuid.uuid4(),
                    assignment_id=assignment.id,
                    topic_id=topic.id,
                    group_name="Nhóm 01 - Đội thi OLP 2026",
                    leader_student_id=student1.id,
                    join_code="GRP001",
                    is_finalized=False,
                )
                db.add(group)
                await db.flush()

                # Add members
                m1 = GroupMember(group_id=group.id, student_id=student1.id, role="LEADER")
                m2 = GroupMember(group_id=group.id, student_id=student2.id, role="MEMBER")
                db.add(m1)
                db.add(m2)
                await db.flush()

                # Seed sample Peer Review: student1 review student2
                pr = PeerReview(
                    id=uuid.uuid4(),
                    assignment_id=assignment.id,
                    reviewer_id=student1.id,
                    reviewee_id=student2.id,
                    total_score=Decimal("88.00"),
                    comment="Thành viên phối hợp rất tốt, hoàn thành đúng hạn các chức năng được phân công.",
                    criteria_scores_json={"contribution": 90, "cooperation": 85, "quality": 89},
                )
                db.add(pr)

        await db.commit()
        print("TV3 demo seed completed successfully!")
        print(f"  Quiz ID      : {QUIZ_ID}")
        print(f"  Assignment ID: {ASSIGNMENT_ID}")


if __name__ == "__main__":
    asyncio.run(seed_tv3_demo())
