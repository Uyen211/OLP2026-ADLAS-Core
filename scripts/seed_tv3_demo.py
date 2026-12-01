# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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
    QuizAttemptQuestion,
    QuizSubmission,
)
from app.modules.course.enums import BloomLevel
from app.modules.examination.enums import QuestionType, QuizStatus, SecurityMode, GradeReleasePolicy, SubmissionStatus

PROJECT_TITLE = "Đồ án nhóm demo TV3: Nền tảng ADLAS"
QUIZ_ID = uuid.UUID("c3333333-3333-3333-3333-333333333333")
FOLDER_CH1_ID = uuid.UUID("f1111111-1111-1111-1111-111111111111")
FOLDER_CH2_ID = uuid.UUID("f2222222-2222-2222-2222-222222222222")


async def _seed_submitted_attempt(db, quiz: Quiz, student_id: uuid.UUID) -> None:
    existing = await db.scalar(select(QuizSubmission.id).where(
        QuizSubmission.quiz_id == quiz.id,
        QuizSubmission.user_id == student_id,
        QuizSubmission.attempt_number == 1,
    ))
    if existing is not None:
        return

    questions = (await db.scalars(select(QuizQuestion).where(
        QuizQuestion.quiz_id == quiz.id,
    ).order_by(QuizQuestion.question_order))).all()
    answers = [
        next((option["key"] for option in question.options_snapshot if option.get("is_correct")), None)
        for question in questions
    ]
    if not questions or any(answer is None for answer in answers):
        raise RuntimeError("The TV3 demo quiz needs questions and correct answers before seeding an attempt.")

    started_at = quiz.available_from or quiz.created_at
    submission = QuizSubmission(
        id=uuid.uuid5(quiz.id, f"adlas:demo:attempt:{student_id}"),
        quiz_id=quiz.id,
        user_id=student_id,
        attempt_number=1,
        started_at=started_at,
        expires_at=started_at + timedelta(minutes=quiz.time_limit_mins),
        tutor_security_mode=quiz.security_mode,
        submitted_at=started_at + timedelta(minutes=1),
        auto_score=Decimal("10.00"),
        final_score=Decimal("10.00"),
        status=SubmissionStatus.AUTO_GRADED.value,
    )
    snapshots = [
        QuizAttemptQuestion(
            id=uuid.uuid5(submission.id, str(question.id)),
            submission_id=submission.id,
            quiz_question_id=question.id,
            question_id=question.question_id,
            lo_id=question.lo_id,
            question_order=question.question_order,
            question_type=question.question_type,
            question_text=question.question_text_snapshot,
            options_snapshot=question.options_snapshot,
            explanation_snapshot=question.explanation_snapshot,
            default_points=question.default_points,
        )
        for question in questions
    ]
    submission.student_answers = {str(snapshot.id): answer for snapshot, answer in zip(snapshots, answers)}
    db.add(submission)
    await db.flush()
    db.add_all(snapshots)



async def seed_tv3_demo() -> None:
    async with AsyncSessionLocal() as db:
        print("Starting TV3 demo seed...")

        # 1. Fetch Course IT4409 and Users
        course = await db.scalar(select(Course).where(
            Course.course_code == "IT4409",
            Course.section_code == "L01",
            Course.semester == "HK1-2026-2027",
        ))
        if course is None:
            raise RuntimeError("TV3 demo requires IT4409 / L01. Run the unified seed.")

        users = {}
        for name in ("teacher1", "student1", "student2"):
            user = await db.scalar(select(User).where(User.email == f"{name}@adlas.edu.vn"))
            if user is None:
                raise RuntimeError(f"TV3 demo account {name} is missing. Run the unified seed.")
            users[name] = user
        teacher, student1, student2 = (users[name] for name in ("teacher1", "student1", "student2"))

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
        bank = (await db.execute(select(QuestionBank).where(QuestionBank.course_id == course.id, QuestionBank.category_name == "Ngân hàng Trắc nghiệm Chuẩn IT4409"))).scalar_one_or_none()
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

        sample_questions = []
        for text, folder_id, diff, bloom, opts in sample_questions_data:
            existing_q = (await db.execute(select(Question).where(Question.bank_id == bank.id, Question.folder_id == folder_id, Question.question_text == text))).scalar_one_or_none()
            if existing_q is not None:
                sample_questions.append(existing_q)
            else:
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
                sample_questions.append(q)
        await db.flush()

        # 4. Seed Quiz Exam with Strict Proctoring
        now = datetime.now(timezone.utc)
        existing_quiz = (await db.execute(select(Quiz).where(Quiz.id == QUIZ_ID))).scalar_one_or_none()
        quiz = existing_quiz
        if quiz is not None and quiz.course_id != course.id:
            raise RuntimeError("The TV3 demo quiz ID belongs to another course.")
        if quiz is None:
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
            for idx, q_item in enumerate(sample_questions):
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

        await db.flush()
        await _seed_submitted_attempt(db, quiz, student2.id)

        # Use a dedicated group project; never repurpose the TV2 individual assignment.
        assignment_id = uuid.uuid5(course.id, "adlas:demo:tv3:group-project")
        assignment = await db.get(Assignment, assignment_id)
        if assignment is None:
            assignment = Assignment(
                id=assignment_id,
                course_id=course.id,
                title=PROJECT_TITLE,
                instructions="Làm việc theo nhóm, chọn đề tài và nộp báo cáo thiết kế ADLAS.",
                is_group_assignment=True,
                assignment_type="group_project",
                group_min_size=2,
                is_peer_review_required=True,
                is_viva_required=False,
                is_published=True,
                available_from=now - timedelta(days=1),
                due_date=now + timedelta(days=14),
                until_date=now + timedelta(days=19),
                created_by=teacher.id,
            )
            db.add(assignment)
            await db.flush()

        topic_id = uuid.uuid5(assignment.id, "topic:TP-01")
        topic = await db.get(ProjectTopic, topic_id)
        if topic is None:
            topic = ProjectTopic(
                id=topic_id,
                assignment_id=assignment.id,
                topic_code="TP-01",
                title="Thiết kế hệ thống đánh giá học tập ADLAS",
                max_groups=5,
                current_groups_count=0,
                is_active=True,
            )
            db.add(topic)
            await db.flush()

        group_id = uuid.uuid5(assignment.id, "group:01")
        group = await db.get(StudentGroup, group_id)
        if group is None:
            group = StudentGroup(
                id=group_id,
                assignment_id=assignment.id,
                topic_id=topic.id,
                group_name="Nhóm 01 - Đội thi OLP 2026",
                leader_student_id=student1.id,
                join_code=group_id.hex[:8].upper(),
                is_finalized=False,
            )
            db.add(group)
            topic.current_groups_count += 1
            await db.flush()

        for user, role in ((student1, "LEADER"), (student2, "MEMBER")):
            member = await db.scalar(select(GroupMember.id).where(
                GroupMember.group_id == group.id, GroupMember.student_id == user.id,
            ))
            if member is None:
                db.add(GroupMember(group_id=group.id, student_id=user.id, role=role))

        review = await db.scalar(select(PeerReview.id).where(
            PeerReview.assignment_id == assignment.id,
            PeerReview.milestone_id.is_(None),
            PeerReview.reviewer_id == student1.id,
            PeerReview.reviewee_id == student2.id,
        ).limit(1))
        if review is None:
            db.add(PeerReview(
                assignment_id=assignment.id,
                reviewer_id=student1.id,
                reviewee_id=student2.id,
                total_score=Decimal("88.00"),
                comment="Thành viên phối hợp tốt và hoàn thành đúng hạn.",
                criteria_scores_json={"contribution": 90, "cooperation": 85, "quality": 89},
            ))

        await db.commit()
        print("TV3 demo seed completed successfully!")
        print(f"  Quiz ID      : {QUIZ_ID}")
        print(f"  Assignment ID: {assignment.id}")


if __name__ == "__main__":
    asyncio.run(seed_tv3_demo())
