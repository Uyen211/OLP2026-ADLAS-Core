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

"""Wipe all existing data and seed 1 clean, complete end-to-end course with 5 students."""

import asyncio
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import hashlib
import os
import sys
import uuid

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import text
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder
from app.modules.assessment.models import (
    Assignment,
    AssignmentSubmission,
    GroupMember,
    IntegrityPledge,
    ProjectTopic,
    Rubric,
    RubricCriteria,
    StudentGroup,
    SubmissionArtifact,
    SubmissionSummary,
    VivaMemberSession,
    VivaTranscript,
)
from app.modules.assessment.pledge_service import PLEDGE_VERSION
from app.modules.attendance.services.attendance_common import pin_digest, sync_attendance_grade
from app.modules.course.enums import BloomLevel, ContextualRole, CourseStatus, EnrollmentStatus
from app.modules.course.models import Course, CourseEnrollment, LearningObjective
from app.modules.examination.enums import GradeReleasePolicy, QuizStatus, SecurityMode
from app.modules.examination.models import (
    Question,
    QuestionBank,
    QuestionFolder,
    Quiz,
    QuizAttemptQuestion,
    QuizQuestion,
    QuizSubmission,
)
from app.modules.examination.services.quiz_grade_link_helper import sync_quiz_grade_link
from app.modules.gradebook.models import (
    AIGradingSuggestion,
    CourseGradebookCategory,
    GradebookGroup,
)
from app.modules.gradebook.public_api import GradebookPublicService
from app.modules.gradebook.service import GradebookService
from app.modules.identity.repository import IdentityRepository
from app.modules.system.models import User
from seed_tv2_extension import persist_tv2_diagnostics, seed_tv2_demo_data
from seed_tv3_exam_helper import (
    build_rubric_scores_payload,
    link_question_learning_objectives,
    populate_quiz_attempt_details,
    seed_peer_reviews,
)


async def wipe_all_data(db) -> None:
    """Truncate all application tables while preserving schema_migrations."""
    rows = (
        await db.execute(
            text(
                """
                SELECT schemaname || '.' || tablename AS fqname
                FROM pg_tables
                WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
                  AND tablename <> 'schema_migrations'
                ORDER BY schemaname, tablename
                """
            )
        )
    ).scalars().all()
    if rows:
        joined = ", ".join(rows)
        await db.execute(text(f"TRUNCATE TABLE {joined} RESTART IDENTITY CASCADE"))
        await db.commit()
    print(f"Wiped {len(rows)} tables.")


def _checksum(payload: str) -> str:
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


async def build_live_repo_evidence(
    repo_url: str, assignment_title: str, rubric_dict: dict, *, use_live_ai: bool = False
):
    """Build Repomix digest, Viva questions, and AI rubric proposal (live AI optional via --live-ai)."""
    ai = AIGatewayService()
    digest_builder = UniversalDigestBuilder(ai_gateway=ai)
    digest = None
    if use_live_ai:
        try:
            digest = await digest_builder.build_digest(
                file_path=None,
                git_repo_url=repo_url,
                project_title="ADLAS Cloud Microservices Demo",
                assignment_title=assignment_title,
            )
        except Exception as exc:
            print(f"Repomix/Digest warning ({type(exc).__name__}): {exc}")

    digest_text = (
        digest.content
        if digest and digest.content
        else "Repository GitHub: cấu trúc dự án gồm README, module API FastAPI, kiểm thử tự động pytest và Dockerfile."
    )
    digest_type = digest.digest_type if digest else "git_repo"
    digest_sha = (
        digest.metadata.get("sha256")
        if digest and isinstance(digest.metadata, dict) and digest.metadata.get("sha256")
        else _checksum(repo_url)
    )
    digest_meta = digest.metadata if digest else {"source": "fallback", "repo_url": repo_url}

    questions = None
    if use_live_ai:
        try:
            questions = await ai.generate_viva_questions(
                assignment_title=assignment_title,
                assignment_instructions="Xây dựng dịch vụ backend chuẩn REST API, xử lý lỗi và kiểm thử tự động.",
                digest_type=digest_type,
                digest_content=digest_text,
                ai_disclosure={"self_contribution_pct": 85, "tools_used": ["GitHub Copilot"], "usage_description": "Hỗ trợ viết boilerplate và test."},
                question_count=3,
                course_name="Phát triển Ứng dụng Web & Hệ thống Phân tán",
                project_title="ADLAS Cloud Microservices Demo",
                difficulty="MEDIUM",
            )
        except Exception as exc:
            print(f"Viva generation warning ({type(exc).__name__}): {exc}")

    if not questions or len(questions) < 3:
        questions = [
            {
                "id": "q1",
                "question_index": 1,
                "total_questions": 3,
                "category": "DEFENSE",
                "question_text": "Hãy giải thích kiến trúc phân tầng giữa Router, Service và Repository trong repository bạn đã nộp và lý do tách biệt các tầng này.",
            },
            {
                "id": "q2",
                "question_index": 2,
                "total_questions": 3,
                "category": "DEFENSE",
                "question_text": "Khi xử lý dữ liệu đầu vào không hợp lệ hoặc xung đột đồng thời, hệ thống của bạn trả về mã lỗi HTTP và đảm bảo tính toàn vẹn như thế nào?",
            },
            {
                "id": "q3",
                "question_index": 3,
                "total_questions": 3,
                "category": "DEFENSE",
                "question_text": "Bạn đã viết những kịch bản kiểm thử tự động nào cho các trường hợp biên và phần nào trong mã nguồn có sự hỗ trợ của công cụ AI?",
            },
        ]

    proposal = None
    if use_live_ai:
        try:
            proposal = await ai.propose_rubric_scores(
                rubric=rubric_dict,
                evidence=[
                    {"type": "digest", "content": digest_text[:3000]},
                    {"type": "viva", "content": "Sinh viên trả lời đầy đủ về phân tầng kiến trúc, xử lý lỗi và unit test."},
                ],
            )
        except Exception as exc:
            print(f"AI grading proposal warning ({type(exc).__name__}): {exc}")

    if not proposal or not proposal.get("criteria_proposals"):
        proposal = {
            "evidence_status": "SUFFICIENT",
            "overall_summary": "Mã nguồn tổ chức rõ ràng theo kiến trúc phân tầng, có xử lý ngoại lệ và kiểm thử biên đầy đủ.",
            "provider_model": "gemini-3-flash-preview",
            "criteria_proposals": [
                {
                    "criteria_id": c["id"],
                    "criteria_title": c["title"],
                    "proposed_score": round(float(c["max_points"]) * 0.85, 1),
                    "max_points": float(c["max_points"]),
                    "rationale": "Đáp ứng tốt yêu cầu kiến trúc, mã nguồn sạch và có dẫn chứng trong repository.",
                    "evidence_citations": [repo_url],
                }
                for c in rubric_dict["criteria"]
            ],
        }

    return digest_text, digest_type, digest_sha, digest_meta, questions, proposal


async def seed_clean_demo() -> None:
    now = datetime.now(timezone.utc)
    repo_url = "https://github.com/octocat/Hello-World"

    async with AsyncSessionLocal() as db:
        await wipe_all_data(db)

        id_repo = IdentityRepository(db)

        async def create_user(email: str, code: str, full_name: str, password: str, role: str) -> User:
            return await id_repo.create_user(
                email=email,
                user_code=code,
                full_name=full_name,
                password_hash=hash_password(password),
                system_role=role,
            )

        admin = await create_user("admin@adlas.edu.vn", "ADM202601", "Quản trị viên Hệ thống", "AdminPass123!", "ADMIN")
        teacher = await create_user("teacher1@adlas.edu.vn", "GV202601", "TS. Nguyễn Minh Tuấn", "TeacherPass123!", "TEACHER")
        student_defs = [
            ("student1@adlas.edu.vn", "SV2026001", "Lê Hoàng Nam"),
            ("student2@adlas.edu.vn", "SV2026002", "Phạm Thị Mai"),
            ("student3@adlas.edu.vn", "SV2026003", "Trần Quốc Bảo"),
            ("student4@adlas.edu.vn", "SV2026004", "Nguyễn Ngọc Linh"),
            ("student5@adlas.edu.vn", "SV2026005", "Võ Minh Khoa"),
        ]
        students = [await create_user(e, c, n, "StudentPass123!", "USER") for e, c, n in student_defs]
        await db.flush()

        # 1. One Course + Enrollments + Learning Objectives
        course = Course(
            id=uuid.UUID("11111111-1111-4111-8111-111111111111"),
            course_code="IT4409",
            section_code="N01",
            name="Phát triển Ứng dụng Web & Hệ thống Phân tán",
            semester="HK1-2026-2027",
            credits=3,
            start_date=date(2026, 9, 1),
            end_date=date(2026, 12, 31),
            syllabus_text="<p>Học phần trang bị kiến thức về kiến trúc Web, REST API, Microservices, bảo mật và kiểm thử tự động.</p>",
            join_code="WEB440",
            is_enrollment_open=True,
            is_template=False,
            status=CourseStatus.PUBLISHED.value,
            created_by=teacher.id,
        )
        db.add(course)
        await db.flush()

        db.add(CourseEnrollment(
            course_id=course.id, user_id=teacher.id,
            contextual_role=ContextualRole.INSTRUCTOR.value, enrollment_status=EnrollmentStatus.ACTIVE.value,
        ))
        for stu in students:
            db.add(CourseEnrollment(
                course_id=course.id, user_id=stu.id,
                contextual_role=ContextualRole.STUDENT.value, enrollment_status=EnrollmentStatus.ACTIVE.value,
            ))

        lo1 = LearningObjective(course_id=course.id, code="LO1", description="Thiết kế kiến trúc REST API & phân tầng dịch vụ Backend", bloom_level=BloomLevel.APPLY.value)
        lo2 = LearningObjective(course_id=course.id, code="LO2", description="Xây dựng giao diện React hiện đại và đồng bộ trạng thái", bloom_level=BloomLevel.APPLY.value)
        lo3 = LearningObjective(course_id=course.id, code="LO3", description="Triển khai bảo mật, kiểm thử tự động và giám sát hệ thống", bloom_level=BloomLevel.ANALYZE.value)
        db.add_all([lo1, lo2, lo3])
        await db.flush()

        # 2. Gradebook Categories (10% + 30% + 20% + 40% = 100%) & Groups
        from sqlalchemy import select
        cat_weights = {"attendance": Decimal("10.00"), "assignments": Decimal("30.00"), "midterm": Decimal("20.00"), "final": Decimal("40.00")}
        for idx_cat, (ckey, cw) in enumerate(cat_weights.items(), start=1):
            existing_cat = (
                await db.execute(
                    select(CourseGradebookCategory).where(
                        CourseGradebookCategory.course_id == course.id,
                        CourseGradebookCategory.category_key == ckey,
                    )
                )
            ).scalar_one_or_none()
            if existing_cat is not None:
                existing_cat.weight_percent = cw
                existing_cat.display_order = idx_cat
                existing_cat.is_active = True
            else:
                db.add(CourseGradebookCategory(course_id=course.id, category_key=ckey, weight_percent=cw, display_order=idx_cat))

        async def ensure_group(ckey: str, gname: str, mode: str, *, is_hurdle: bool = False, hurdle_min: Decimal | None = None):
            grp = (
                await db.execute(
                    select(GradebookGroup).where(
                        GradebookGroup.course_id == course.id,
                        GradebookGroup.category_key == ckey,
                    ).limit(1)
                )
            ).scalar_one_or_none()
            if grp is not None:
                grp.group_name = gname
                grp.distribution_mode = mode
                grp.weight_percent = Decimal("100.00")
                grp.is_hurdle = is_hurdle
                grp.hurdle_min_score = hurdle_min
                grp.is_active = True
                return grp
            grp = GradebookGroup(
                course_id=course.id, group_name=gname, category_scope=ckey, category_key=ckey,
                weight_percent=Decimal("100.00"), distribution_mode=mode,
                is_hurdle=is_hurdle, hurdle_min_score=hurdle_min, is_active=True,
            )
            db.add(grp)
            await db.flush()
            return grp

        g_att = await ensure_group("attendance", "Chuyên cần", "EQUAL")
        g_asn = await ensure_group("assignments", "Bài tập", "CUSTOM")
        g_mid = await ensure_group("midterm", "Giữa kỳ", "CUSTOM")
        g_fin = await ensure_group("final", "Cuối kỳ", "CUSTOM", is_hurdle=True, hurdle_min=Decimal("4.00"))
        await db.flush()

        gb_public = GradebookPublicService(db)

        # 3. Attendance History (4 closed sessions + 1 active session)
        await db.execute(
            text(
                """
                INSERT INTO attendance.course_policies (course_id, count_excused_as_present, late_policy, exam_ban_enabled, absence_threshold_percent, updated_by)
                VALUES (:c, false, '{"late_grace_minutes": 15}'::jsonb, true, 25.00, :u)
                """
            ),
            {"c": course.id, "u": teacher.id},
        )
        await gb_public.attendance_column(course.id)

        closed_sessions = [
            ("Buổi 1: Tổng quan Kiến trúc Web & HTTP", now - timedelta(days=21)),
            ("Buổi 2: Thiết kế REST API & PostgreSQL", now - timedelta(days=14)),
            ("Buổi 3: Xác thực JWT & Phân quyền RBAC", now - timedelta(days=7)),
            ("Buổi 4: Microservices & Docker Compose", now - timedelta(days=3)),
        ]
        # Attendance matrix per student across 4 closed sessions
        att_matrix = [
            ["PRESENT", "PRESENT", "PRESENT", "PRESENT"],          # student1 -> 10.0
            ["PRESENT", "LATE", "PRESENT", "PRESENT"],             # student2 -> 10.0
            ["PRESENT", "PRESENT", "ABSENT_UNEXCUSED", "PRESENT"], # student3 -> 7.5
            ["PRESENT", "ABSENT_EXCUSED", "ABSENT_UNEXCUSED", "PRESENT"], # student4 -> 5.0
            ["PRESENT", "PRESENT", "PRESENT", "ABSENT_UNEXCUSED"], # student5 -> 7.5
        ]
        for s_idx, (s_title, s_start) in enumerate(closed_sessions):
            sess_id = uuid.uuid4()
            await db.execute(
                text(
                    """
                    INSERT INTO attendance.sessions
                    (id, course_id, title, session_date, scheduled_at, status, duration_seconds, rotation_seconds, opened_by, opened_at, closed_at, starts_at, valid_until)
                    VALUES (:id, :c, :t, :sd, :sa, 'CLOSED', 3600, 30, :u, :oa, :ca, :st, :vu)
                    """
                ),
                {
                    "id": sess_id, "c": course.id, "t": s_title, "sd": s_start.date(), "sa": s_start,
                    "u": teacher.id, "oa": s_start, "ca": s_start + timedelta(hours=1),
                    "st": s_start, "vu": s_start + timedelta(hours=1),
                },
            )
            for stu_idx, stu in enumerate(students):
                st_val = att_matrix[stu_idx][s_idx]
                checked_at = s_start + timedelta(minutes=5) if st_val in ("PRESENT", "LATE") else None
                await db.execute(
                    text(
                        """
                        INSERT INTO attendance.records
                        (session_id, student_id, status, check_in_method, checked_in_at, updated_by, course_id)
                        VALUES (:sid, :uid, :st, :m, :cat, :ub, :c)
                        """
                    ),
                    {
                        "sid": sess_id, "uid": stu.id, "st": st_val,
                        "m": "PIN" if st_val in ("PRESENT", "LATE") else "MANUAL",
                        "cat": checked_at, "ub": teacher.id, "c": course.id,
                    },
                )

        # 1 ACTIVE attendance session right now with PIN 482910
        active_sess_id = uuid.uuid4()
        await db.execute(
            text(
                """
                INSERT INTO attendance.sessions
                (id, course_id, title, session_date, scheduled_at, status, duration_seconds, rotation_seconds, opened_by, opened_at, starts_at, valid_until)
                VALUES (:id, :c, :t, :sd, :sa, 'ACTIVE', 7200, 30, :u, :oa, :st, :vu)
                """
            ),
            {
                "id": active_sess_id, "c": course.id, "t": "Buổi 5: Thực hành Kiểm thử & Bảo vệ Đồ án",
                "sd": now.date(), "sa": now, "u": teacher.id, "oa": now,
                "st": now, "vu": now + timedelta(hours=2),
            },
        )
        await db.execute(
            text(
                """
                INSERT INTO attendance.session_tokens
                (session_id, generation, qr_token_hash, pin_hmac, valid_from, valid_until)
                VALUES (:sid, 1, :qh, :ph, :vf, :vu)
                """
            ),
            {
                "sid": active_sess_id,
                "qh": _checksum(f"qr:{active_sess_id}:1"),
                "ph": pin_digest("482910"),
                "vf": now,
                "vu": now + timedelta(hours=2),
            },
        )
        await sync_attendance_grade(db, course.id, teacher)

        # 4. Two Assignments (Individual 40% + Group 60%)
        asn1 = Assignment(
            course_id=course.id,
            title="Bài tập 1: Xây dựng REST API với FastAPI & Kiểm thử tự động",
            instructions="<p>Xây dựng dịch vụ REST API quản lý tài nguyên, tích hợp xác thực JWT, kiểm thử tự động pytest và nộp kèm link GitHub.</p>",
            submission_type="HYBRID",
            allowed_extensions=".zip,.pdf,.docx",
            max_file_size_mb=25,
            is_group_assignment=False,
            is_peer_review_required=False,
            submission_schedule_mode="SINGLE",
            grade_group_id=g_asn.id,
            is_graded=True,
            grade_category="ASSIGNMENT",
            weight_percent=Decimal("40.00"),
            due_date=now + timedelta(days=7),
            until_date=now + timedelta(days=12),
            late_penalty_percent=Decimal("5.00"),
            is_viva_required=True,
            viva_question_count=3,
            viva_difficulty="MEDIUM",
            ai_policy_level="YELLOW",
            is_published=True,
            max_points=Decimal("10.0"),
            created_by=teacher.id,
        )
        asn2 = Assignment(
            course_id=course.id,
            title="Bài tập 2 (Nhóm): Thiết kế & Triển khai Hệ thống Microservices",
            instructions="<p>Thành lập nhóm 2-3 sinh viên, chọn đề tài và xây dựng hệ thống Microservices hoàn chỉnh kèm Docker Compose và tài liệu kiến trúc.</p>",
            submission_type="HYBRID",
            allowed_extensions=".zip,.pdf,.docx",
            max_file_size_mb=50,
            is_group_assignment=True,
            assignment_type="PROJECT",
            group_formation_mode="SELF_FORM",
            group_min_size=2,
            group_max_size=3,
            topic_management_mode="INSTRUCTOR_PROVIDED",
            is_peer_review_required=True,
            submission_schedule_mode="SINGLE",
            grade_group_id=g_asn.id,
            is_graded=True,
            grade_category="ASSIGNMENT",
            weight_percent=Decimal("60.00"),
            due_date=now + timedelta(days=14),
            until_date=now + timedelta(days=19),
            late_penalty_percent=Decimal("5.00"),
            is_viva_required=True,
            viva_question_count=3,
            viva_difficulty="MEDIUM",
            ai_policy_level="YELLOW",
            is_published=True,
            max_points=Decimal("10.0"),
            created_by=teacher.id,
        )
        db.add_all([asn1, asn2])
        await db.flush()

        col_asn1 = await gb_public.register_source_column(
            course_id=course.id, group_id=g_asn.id, item_type="ASSIGNMENT", item_id=asn1.id,
            title=asn1.title, max_points=Decimal("10"), weight_within_group=Decimal("40.00"),
        )
        col_asn2 = await gb_public.register_source_column(
            course_id=course.id, group_id=g_asn.id, item_type="ASSIGNMENT", item_id=asn2.id,
            title=asn2.title, max_points=Decimal("10"), weight_within_group=Decimal("60.00"),
        )

        # Rubrics for Assignment 1 & 2
        async def create_rubric(asn: Assignment) -> tuple[Rubric, dict, list]:
            r = Rubric(assignment_id=asn.id, title=f"Rubric chấm điểm - {asn.title[:60]}", total_points=Decimal("10.0"), is_frozen=True, version=1)
            db.add(r)
            await db.flush()
            c_defs = [
                ("C1", "Kiến trúc mã nguồn & Clean Code", Decimal("4.0"), lo1.id),
                ("C2", "Chức năng nghiệp vụ & Xử lý lỗi", Decimal("3.0"), lo2.id),
                ("C3", "Kiểm thử tự động & Tài liệu kỹ thuật", Decimal("3.0"), lo3.id),
            ]
            c_objs = []
            for idx, (code, ctitle, pts, loid) in enumerate(c_defs, start=1):
                crit = RubricCriteria(
                    rubric_id=r.id, lo_id=loid, competency_code=code, title=ctitle,
                    description=f"Đánh giá tiêu chí {ctitle}", max_points=pts,
                    rating_levels=[
                        {"level": "Xuất sắc", "points": float(pts), "description": "Hoàn thiện đầy đủ, vượt kỳ vọng"},
                        {"level": "Đạt", "points": round(float(pts) * 0.75, 1), "description": "Đáp ứng yêu cầu cơ bản"},
                        {"level": "Chưa đạt", "points": 0, "description": "Thiếu hoặc sai nghiêm trọng"},
                    ],
                    order_index=idx,
                )
                db.add(crit)
                c_objs.append(crit)
            await db.flush()
            r_dict = {
                "title": r.title,
                "total_points": 10.0,
                "criteria": [{"id": str(c.id), "title": c.title, "max_points": float(c.max_points)} for c in c_objs],
            }
            return r, r_dict, c_objs

        rubric1, rubric1_dict, rubric1_criteria = await create_rubric(asn1)
        rubric2, rubric2_dict, rubric2_criteria = await create_rubric(asn2)

        use_live_ai = "--live-ai" in sys.argv
        digest_text, digest_type, digest_sha, digest_meta, viva_qs, ai_prop1 = await build_live_repo_evidence(
            repo_url, asn1.title, rubric1_dict, use_live_ai=use_live_ai
        )
        _, _, _, _, viva_qs2, ai_prop2 = await build_live_repo_evidence(
            repo_url, asn2.title, rubric2_dict, use_live_ai=use_live_ai
        )

        sample_answers = [
            "Trong mã nguồn, em phân tách rõ ba tầng Router, Service và Repository nhằm đảm bảo mỗi tầng chỉ giữ một trách nhiệm duy nhất. Tầng Router chỉ nhận và kiểm tra dữ liệu đầu vào bằng Pydantic, tầng Service xử lý nghiệp vụ và điều phối giao dịch cơ sở dữ liệu, còn tầng Repository đóng gói các truy vấn SQLAlchemy để dễ kiểm thử độc lập.",
            "Khi dữ liệu đầu vào vi phạm ràng buộc hoặc xảy ra xung đột đồng thời, hệ thống ném các ngoại lệ nghiệp vụ kế thừa từ tầng domain và chuyển đổi thành mã HTTP 400, 409 hoặc 422 kèm thông báo tiếng Việt rõ ràng. Với thao tác cập nhật điểm hay trạng thái, em sử dụng khóa giao dịch để tránh ghi đè dữ liệu.",
            "Em đã xây dựng bộ unit test cho các trường hợp biên như danh sách rỗng, trọng số không hợp lệ, lỗi mạng khi đóng gói repo và kiểm tra tính bất biến của dữ liệu sau khi nộp bài. Công cụ AI chỉ được dùng để gợi ý cấu trúc test mẫu và giải thích thông báo lỗi, toàn bộ logic nghiệp vụ do em tự cài đặt.",
        ]

        # Assignment 1 Submissions (Students 1-4 GRADED with full Viva + AI proposal; Student 5 PENDING_VIVA)
        asn1_scores = [Decimal("9.0"), Decimal("8.5"), Decimal("7.5"), Decimal("8.0")]
        for idx, stu in enumerate(students):
            is_completed = idx < 4
            sub_id = uuid.uuid4()
            pledge = IntegrityPledge(
                assignment_id=asn1.id, user_id=stu.id, pledge_version=PLEDGE_VERSION,
                ai_policy_level="YELLOW", self_contribution_pct=85,
                ai_disclosure_snapshot={"self_contribution_pct": 85, "tools_used": ["GitHub Copilot"], "usage_description": "Hỗ trợ sinh khung unit test biên."},
                current_hash=_checksum(f"pledge:{asn1.id}:{stu.id}"),
            )
            sub = AssignmentSubmission(
                id=sub_id, assignment_id=asn1.id, user_id=stu.id, rubric_version=1, version=1,
                project_title=f"Dịch vụ REST API FastAPI - {stu.full_name}",
                git_repo_url=repo_url,
                comments="Bài nộp hoàn chỉnh kèm link GitHub và kiểm thử tự động.",
                ai_disclosure_data={"self_contribution_pct": 85, "tools_used": ["GitHub Copilot"], "usage_description": "Hỗ trợ sinh khung unit test biên."},
                self_contribution_pct=85, is_pledge_signed=True,
                submitted_at=now - timedelta(days=2, hours=idx),
                status="GRADED" if is_completed else "PENDING_VIVA",
            )
            db.add_all([pledge, sub])
            await db.flush()

            db.add(SubmissionArtifact(
                submission_id=sub.id, artifact_type="LINK", source_url=repo_url,
                original_name="GitHub Repository", scan_status="CLEAN",
            ))
            db.add(SubmissionSummary(
                submission_id=sub.id, submission_version=1, input_digest_sha256=digest_sha,
                summary_text=digest_text, digest_type=digest_type, summary_metadata=digest_meta,
                provider_model="gemini-3-flash-preview", prompt_version="submission-summary-v1", status="COMPLETED",
            ))

            answers_map = {}
            if is_completed:
                for q_idx, q in enumerate(viva_qs):
                    answers_map[str(q["id"])] = {
                        "question_id": str(q["id"]),
                        "question_index": q["question_index"],
                        "answer_text": sample_answers[q_idx % len(sample_answers)],
                        "word_count": len(sample_answers[q_idx % len(sample_answers)].split()),
                        "submitted_at": (now - timedelta(days=1, hours=idx)).isoformat(),
                    }

            db.add(VivaTranscript(
                submission_id=sub.id,
                status="COMPLETED" if is_completed else "READY",
                current_question_index=3 if is_completed else 0,
                started_at=now - timedelta(days=1, hours=idx),
                completed_at=(now - timedelta(days=1, hours=idx) + timedelta(minutes=8)) if is_completed else None,
                duration_seconds=480 if is_completed else None,
                sealed_at=(now - timedelta(days=1, hours=idx) + timedelta(minutes=8)) if is_completed else None,
                evidence_checksum=_checksum(f"viva:{sub.id}") if is_completed else None,
                violation_logs=[],
                questions_answers={
                    "total_questions": 3,
                    "current_index": 3 if is_completed else 1,
                    "questions": viva_qs,
                    "answers": answers_map,
                    "ai_digest_summary": digest_text,
                    "digest_type": digest_type,
                    "summary_status": "COMPLETED",
                },
            ))

            db.add(AIGradingSuggestion(
                submission_id=sub.id, assignment_id=asn1.id, course_id=course.id, student_id=stu.id,
                submission_version=1, rubric_id=rubric1.id, rubric_version=1,
                evidence_status=ai_prop1["evidence_status"], status="COMPLETED",
                overall_summary=ai_prop1["overall_summary"],
                criteria_proposals=ai_prop1["criteria_proposals"],
                input_digest_sha256=digest_sha,
                provider_model=ai_prop1.get("provider_model", "gemini-3-flash-preview"),
                requested_by=teacher.id, completed_at=now - timedelta(hours=12),
            ))

            if is_completed:
                g1 = await gb_public.upsert_published_score(
                    course_id=course.id, column_id=col_asn1.id, user_id=stu.id,
                    score=asn1_scores[idx], actor_id=teacher.id, source_type="SYSTEM",
                    source_ref=sub.id, reason="Chấm bài tập 1 qua SpeedGrader kèm minh chứng Viva",
                )
                g1.rubric_scores = build_rubric_scores_payload(rubric1_criteria, asn1_scores[idx])
                g1.instructor_feedback = "Kiến trúc rõ ràng, trả lời Viva mạch lạc và kiểm thử đầy đủ."

        # Assignment 2: Topics, 2 Groups (Students 1+2, Students 3+4), Group Submissions, VivaMemberSession, Grades
        tp1 = ProjectTopic(assignment_id=asn2.id, topic_code="TP-01", title="Hệ thống Đặt vé & Thanh toán Microservices", description="API Gateway, Kafka/RabbitMQ và PostgreSQL.", max_groups=2, current_groups_count=1, is_active=True)
        tp2 = ProjectTopic(assignment_id=asn2.id, topic_code="TP-02", title="Nền tảng Quản lý Học tập Phân tán", description="Kiến trúc đa module tách biệt Service và Sổ điểm.", max_groups=2, current_groups_count=1, is_active=True)
        tp3 = ProjectTopic(assignment_id=asn2.id, topic_code="TP-03", title="Hệ thống Giám sát Log & Cảnh báo Thời gian thực", description="Thu thập log phân tán và dashboard trực quan.", max_groups=2, current_groups_count=0, is_active=True)
        db.add_all([tp1, tp2, tp3])
        await db.flush()

        grp1 = StudentGroup(assignment_id=asn2.id, topic_id=tp1.id, group_name="Nhóm 01 - Cloud Native", leader_student_id=students[0].id, join_code="CLD001", is_finalized=True)
        grp2 = StudentGroup(assignment_id=asn2.id, topic_id=tp2.id, group_name="Nhóm 02 - Distributed API", leader_student_id=students[2].id, join_code="DST002", is_finalized=True)
        db.add_all([grp1, grp2])
        await db.flush()

        db.add_all([
            GroupMember(group_id=grp1.id, student_id=students[0].id, role="LEADER"),
            GroupMember(group_id=grp1.id, student_id=students[1].id, role="MEMBER"),
            GroupMember(group_id=grp2.id, student_id=students[2].id, role="LEADER"),
            GroupMember(group_id=grp2.id, student_id=students[3].id, role="MEMBER"),
        ])
        await db.flush()

        group_configs = [
            (grp1, [students[0], students[1]], Decimal("9.5")),
            (grp2, [students[2], students[3]], Decimal("8.0")),
        ]
        for grp, members, grp_score in group_configs:
            leader = members[0]
            sub_g = AssignmentSubmission(
                assignment_id=asn2.id, user_id=leader.id, group_id=grp.id, rubric_version=1, version=1,
                project_title=f"Đồ án {grp.group_name}",
                git_repo_url=repo_url,
                group_beneficiary_snapshot=[{"student_id": str(m.id), "student_name": m.full_name, "role": "LEADER" if i == 0 else "MEMBER"} for i, m in enumerate(members)],
                comments="Nhóm đã hoàn thiện kiến trúc Microservices và kiểm thử tích hợp.",
                ai_disclosure_data={"self_contribution_pct": 90, "tools_used": [], "usage_description": ""},
                self_contribution_pct=90, is_pledge_signed=True,
                submitted_at=now - timedelta(days=1), status="GRADED",
            )
            db.add(sub_g)
            await db.flush()

            db.add(SubmissionArtifact(submission_id=sub_g.id, artifact_type="LINK", source_url=repo_url, original_name="GitHub Group Repo", scan_status="CLEAN"))
            summary_g = SubmissionSummary(
                submission_id=sub_g.id, submission_version=1, input_digest_sha256=digest_sha,
                summary_text=digest_text, digest_type=digest_type, summary_metadata=digest_meta,
                provider_model="gemini-3-flash-preview", prompt_version="submission-summary-v1", status="COMPLETED",
            )
            db.add(summary_g)
            await db.flush()

            answers_map_g = {
                str(q["id"]): {
                    "question_id": str(q["id"]),
                    "question_index": q["question_index"],
                    "answer_text": sample_answers[q_idx % len(sample_answers)],
                    "word_count": len(sample_answers[q_idx % len(sample_answers)].split()),
                    "submitted_at": (now - timedelta(hours=10)).isoformat(),
                }
                for q_idx, q in enumerate(viva_qs2)
            }
            for m in members:
                db.add(VivaMemberSession(
                    submission_id=sub_g.id, student_id=m.id, summary_id=summary_g.id, submission_version=1,
                    question_count=3, status="COMPLETED", provider_model="gemini-3-flash-preview",
                    prompt_version="viva-member-v1",
                    started_at=now - timedelta(hours=11), deadline_at=now - timedelta(hours=10, minutes=45),
                    completed_at=now - timedelta(hours=10), sealed_at=now - timedelta(hours=10),
                    evidence_checksum=_checksum(f"viva-member:{sub_g.id}:{m.id}"),
                    questions_answers={"total_questions": 3, "current_index": 3, "questions": viva_qs2, "answers": answers_map_g},
                ))
                db.add(AIGradingSuggestion(
                    submission_id=sub_g.id, assignment_id=asn2.id, course_id=course.id, student_id=m.id,
                    submission_version=1, rubric_id=rubric2.id, rubric_version=1,
                    evidence_status=ai_prop2["evidence_status"], status="COMPLETED",
                    overall_summary=ai_prop2["overall_summary"],
                    criteria_proposals=ai_prop2["criteria_proposals"],
                    input_digest_sha256=digest_sha,
                    provider_model=ai_prop2.get("provider_model", "gemini-3-flash-preview"),
                    requested_by=teacher.id, completed_at=now - timedelta(hours=8),
                ))
                g2 = await gb_public.upsert_published_score(
                    course_id=course.id, column_id=col_asn2.id, user_id=m.id,
                    score=grp_score, actor_id=teacher.id, source_type="SYSTEM",
                    source_ref=sub_g.id, reason="Chấm đồ án nhóm qua SpeedGrader",
                )
                g2.rubric_scores = build_rubric_scores_payload(rubric2_criteria, grp_score)
                g2.instructor_feedback = "Đồ án nhóm triển khai đầy đủ Docker Compose và phân công rõ ràng."

        await seed_peer_reviews(
            db,
            assignment_id=asn2.id,
            groups_with_members=group_configs,
            criteria_list=rubric2_criteria,
            now=now,
        )

        # 5. Examination: Question Bank + Midterm Quiz (100% of Midterm) + Final Quiz (100% of Final)
        bank = QuestionBank(course_id=course.id, category_name="Ngân hàng câu hỏi IT4409")
        db.add(bank)
        await db.flush()
        folder = QuestionFolder(course_id=course.id, folder_name="Kiến thức cốt lõi", created_by=teacher.id)
        db.add(folder)
        await db.flush()

        q_defs = [
            ("Giao thức HTTP là giao thức có trạng thái (Stateful) hay phi trạng thái (Stateless)?", "MULTIPLE_CHOICE", "easy", BloomLevel.REMEMBER.value, [{"key": "A", "text": "Stateless (Phi trạng thái)", "is_correct": True}, {"key": "B", "text": "Stateful (Có trạng thái)", "is_correct": False}, {"key": "C", "text": "Chỉ Stateful với POST", "is_correct": False}, {"key": "D", "text": "Không xác định", "is_correct": False}]),
            ("Mã trạng thái HTTP nào biểu thị xung đột dữ liệu hoặc vi phạm trạng thái tài nguyên (Conflict)?", "MULTIPLE_CHOICE", "medium", BloomLevel.UNDERSTAND.value, [{"key": "A", "text": "401 Unauthorized", "is_correct": False}, {"key": "B", "text": "404 Not Found", "is_correct": False}, {"key": "C", "text": "409 Conflict", "is_correct": True}, {"key": "D", "text": "502 Bad Gateway", "is_correct": False}]),
            ("Những phương thức HTTP nào đảm bảo tính Idempotent theo chuẩn RFC? (Chọn nhiều đáp án)", "MULTI_SELECT", "medium", BloomLevel.APPLY.value, [{"key": "A", "text": "GET", "is_correct": True}, {"key": "B", "text": "PUT", "is_correct": True}, {"key": "C", "text": "DELETE", "is_correct": True}, {"key": "D", "text": "POST", "is_correct": False}, {"key": "E", "text": "CONNECT", "is_correct": False}]),
            ("Trong JWT, phần nào chứa thông tin Payload (claims) của người dùng?", "MULTIPLE_CHOICE", "easy", BloomLevel.REMEMBER.value, [{"key": "A", "text": "Phần thứ nhất (Header)", "is_correct": False}, {"key": "B", "text": "Phần thứ hai (Payload)", "is_correct": True}, {"key": "C", "text": "Phần thứ ba (Signature)", "is_correct": False}, {"key": "D", "text": "Toàn bộ chuỗi đều mã hóa đối xứng", "is_correct": False}]),
            ("Kỹ thuật nào giúp ngăn chặn tấn công SQL Injection hiệu quả nhất ở tầng truy vấn?", "MULTIPLE_CHOICE", "medium", BloomLevel.APPLY.value, [{"key": "A", "text": "Parameterized Queries / Prepared Statements", "is_correct": True}, {"key": "B", "text": "Nối chuỗi trực tiếp trong SQL", "is_correct": False}, {"key": "C", "text": "Ẩn thông báo lỗi trên UI", "is_correct": False}, {"key": "D", "text": "Dùng HTTP GET thay cho POST", "is_correct": False}]),
        ]
        bank_qs = []
        for q_text, q_type, diff, bloom, opts in q_defs:
            q_obj = Question(
                bank_id=bank.id, folder_id=folder.id, bloom_level=bloom, difficulty=diff,
                source_ref="Seed IT4409", question_text=q_text, question_type=q_type,
                default_points=Decimal("2.00"), options=opts, is_active=True, created_at=now, updated_at=now,
            )
            db.add(q_obj)
            bank_qs.append(q_obj)
        await db.flush()
        q_to_lo = await link_question_learning_objectives(db, bank_qs, [lo1, lo2, lo3])

        async def seed_quiz_with_scores(title: str, category: str, scores_list: list[Decimal], days_ago: int):
            quiz = Quiz(
                course_id=course.id, title=title, time_limit_mins=45, max_attempts=1,
                status=QuizStatus.PUBLISHED.value, security_mode=SecurityMode.CONTROLLED.value,
                grade_release_policy=GradeReleasePolicy.IMMEDIATE.value, is_ai_locked=True,
                shuffle_questions=False, shuffle_options=False, snapshot_mode=True,
                strict_mode_enabled=True, max_strikes=3,
                available_from=now - timedelta(days=days_ago), available_until=now + timedelta(days=10),
                grades_published_at=now - timedelta(days=days_ago - 1), created_by=teacher.id,
            )
            db.add(quiz)
            await db.flush()
            await sync_quiz_grade_link(
                db, quiz, grade_category=category, weight_percent=Decimal("100.00"),
                is_graded=True, register_column=True,
            )
            q_snaps = []
            for idx, bq in enumerate(bank_qs, start=1):
                qq = QuizQuestion(
                    quiz_id=quiz.id, question_id=bq.id, question_order=idx,
                    question_type=bq.question_type, question_text_snapshot=bq.question_text,
                    options_snapshot=bq.options, explanation_snapshot=bq.explanation, default_points=bq.default_points,
                )
                db.add(qq)
                q_snaps.append(qq)
            await db.flush()

            col_q = await gb_public.register_source_column(
                course_id=course.id, group_id=quiz.grade_group_id, item_type="EXAMINATION",
                item_id=quiz.id, title=quiz.title, max_points=Decimal("10"), weight_within_group=Decimal("100.00"),
            )
            for idx, stu in enumerate(students[:4]):
                sc = scores_list[idx]
                qsub_id = uuid.uuid4()
                qsub = QuizSubmission(
                    id=qsub_id, quiz_id=quiz.id, user_id=stu.id, attempt_number=1,
                    started_at=now - timedelta(days=days_ago, minutes=40),
                    expires_at=now - timedelta(days=days_ago) + timedelta(minutes=5),
                    submitted_at=now - timedelta(days=days_ago),
                    seq_num=5, student_answers={}, auto_score=sc, final_score=sc, status="GRADED",
                )
                db.add(qsub)
                await db.flush()
                qsub.student_answers = populate_quiz_attempt_details(
                    db,
                    submission_id=qsub.id,
                    q_snaps=q_snaps,
                    q_to_lo=q_to_lo,
                    target_score=sc,
                )
                await gb_public.upsert_published_score(
                    course_id=course.id, column_id=col_q.id, user_id=stu.id,
                    score=sc, actor_id=teacher.id, source_type="SYSTEM", source_ref=qsub.id,
                    reason=f"Công bố điểm {title}",
                )

        await seed_quiz_with_scores("Kiểm tra Giữa kỳ", "midterm", [Decimal("8.5"), Decimal("8.0"), Decimal("7.0"), Decimal("7.5")], days_ago=10)
        await seed_quiz_with_scores("Thi Cuối kỳ", "final", [Decimal("9.0"), Decimal("8.5"), Decimal("6.5"), Decimal("7.5")], days_ago=2)

        await seed_tv2_demo_data(
            db,
            course=course,
            teacher=teacher,
            students=students,
            los=[lo1, lo2, lo3],
            now=now,
        )

        await db.commit()

        # 6. Recalculate Gradebook Final Grades for all 5 students
        async with AsyncSessionLocal() as calc_db:
            res = await GradebookService(calc_db).recalculate(course.id, teacher)
            await calc_db.commit()
            print(f"Recalculated Gradebook: {res.students_calculated} students")

        # 7. Compute and persist TV2 Heatmap diagnostics snapshot
        async with AsyncSessionLocal() as diag_db:
            await persist_tv2_diagnostics(diag_db, course.id)
            await diag_db.commit()
            print("Persisted TV2 Heatmap diagnostics snapshot.")

        # 8. Post-seed integrity verification across TV1, TV2, TV3
        async with AsyncSessionLocal() as vdb:
            checks = {
                "category_weight_sum": "SELECT SUM(weight_percent) FROM gradebook.course_gradebook_categories WHERE course_id = :c",
                "final_grades": "SELECT COUNT(*) FROM gradebook.course_final_grades WHERE course_id = :c",
                "published_grades": "SELECT COUNT(*) FROM gradebook.grades g JOIN gradebook.gradebook_columns gc ON gc.id = g.column_id WHERE gc.course_id = :c AND g.official_score IS NOT NULL",
                "peer_reviews": "SELECT COUNT(*) FROM assessment.peer_reviews pr JOIN assessment.assignments a ON a.id = pr.assignment_id WHERE a.course_id = :c",
                "question_los": "SELECT COUNT(*) FROM examination.question_learning_objectives",
                "learning_modules": "SELECT COUNT(*) FROM learning.modules WHERE course_id = :c",
                "document_chunks": "SELECT COUNT(*) FROM learning.document_chunks",
                "socratic_turns": "SELECT COUNT(*) FROM learning.socratic_turns",
                "class_diagnostics": "SELECT COUNT(*) FROM analytics.class_diagnostics WHERE course_id = :c",
                "notifications": "SELECT COUNT(*) FROM system.user_notifications WHERE course_id = :c",
            }
            summary = {}
            for name, sql in checks.items():
                summary[name] = (await vdb.execute(text(sql), {"c": course.id})).scalar_one()
            assert Decimal(str(summary["category_weight_sum"])) == Decimal("100.00"), summary
            assert summary["final_grades"] == 5, summary
            assert summary["published_grades"] >= 20, summary
            assert summary["peer_reviews"] == 4, summary
            assert summary["question_los"] == 5, summary
            assert summary["learning_modules"] == 3, summary
            assert summary["document_chunks"] == 3, summary
            assert summary["socratic_turns"] == 9, summary
            assert summary["class_diagnostics"] > 0, summary
            assert summary["notifications"] >= 1, summary
            print(f"Post-seed integrity verified: {summary}")

        print("Clean seed complete!")
        print("Accounts:")
        print("  Admin:      admin@adlas.edu.vn / AdminPass123!")
        print("  Instructor: teacher1@adlas.edu.vn / TeacherPass123!")
        print("  Students:   student1@adlas.edu.vn .. student5@adlas.edu.vn / StudentPass123!")
        print("  Course:     IT4409 (Join Code: WEB440) | Active Attendance PIN: 482910")


if __name__ == "__main__":
    asyncio.run(seed_clean_demo())
