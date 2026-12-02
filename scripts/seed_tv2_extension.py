# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""TV2 seed helper: modules, materials, progress, checkpoints, Socratic & heatmap diagnostics."""

from datetime import datetime, timedelta
import uuid
from sqlalchemy import text
from app.modules.analytics.heatmap_service import DiagnosticAggregationService
from app.modules.learning.models import (
    LearningMaterial,
    LearningModule,
    MaterialCheckpoint,
    SocraticExercise,
    SocraticSession,
    SocraticTurn,
    StudentCheckpointAttempt,
)


async def seed_tv2_demo_data(db, *, course, teacher, students, los, now: datetime) -> None:
    """Seed TV2 learning modules, materials, checkpoints, progress and Socratic sessions."""
    lo1, lo2, lo3 = los

    mod1 = LearningModule(
        course_id=course.id,
        title="Tuần 1: Kiến trúc REST API & Phân tầng Backend",
        order_index=1,
        is_published=True,
        created_at=now - timedelta(days=14),
    )
    db.add(mod1)
    await db.flush()

    mod2 = LearningModule(
        course_id=course.id,
        title="Tuần 2: Xây dựng Giao diện React & Đồng bộ Trạng thái",
        order_index=2,
        prerequisite_module_id=mod1.id,
        is_published=True,
        created_at=now - timedelta(days=10),
    )
    mod3 = LearningModule(
        course_id=course.id,
        title="Tuần 3: Bảo mật JWT, Kiểm thử & Giám sát Hệ thống",
        order_index=3,
        is_published=True,
        created_at=now - timedelta(days=5),
    )
    db.add_all([mod2, mod3])
    await db.flush()

    mat_pdf = LearningMaterial(
        module_id=mod1.id,
        lo_id=lo1.id,
        title="Giáo trình Kiến trúc REST API & HTTP",
        material_type="PDF",
        file_url="https://example.org/it4409/rest-api-guide.pdf",
        is_mandatory=True,
        est_duration_minutes=25,
        is_published=True,
        sections_cache={
            "total_pages": 3,
            "sections": [
                {"section_id": 1, "title": "Tài nguyên và HTTP Methods", "start_page": 1, "end_page": 1, "word_count": 220, "summary": "GET, POST, PUT, DELETE và tính idempotent."},
                {"section_id": 2, "title": "Mã trạng thái HTTP", "start_page": 2, "end_page": 2, "word_count": 190, "summary": "Phân biệt 2xx, 4xx (401/403/409) và 5xx."},
                {"section_id": 3, "title": "Phân tầng Router - Service - Repository", "start_page": 3, "end_page": 3, "word_count": 210, "summary": "Tách biệt nghiệp vụ và truy vấn SQLAlchemy."},
            ],
        },
        created_at=now - timedelta(days=13),
    )
    mat_vid = LearningMaterial(
        module_id=mod1.id,
        lo_id=lo1.id,
        title="Video: Thiết kế API chuẩn OpenAPI",
        material_type="VIDEO",
        file_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        is_mandatory=True,
        est_duration_minutes=18,
        is_published=True,
        created_at=now - timedelta(days=12),
    )
    mat_react = LearningMaterial(
        module_id=mod2.id,
        lo_id=lo2.id,
        title="Slide: React Hooks & Zustand State",
        material_type="SLIDE",
        file_url="https://example.org/it4409/react-hooks-slides.pptx",
        is_mandatory=True,
        est_duration_minutes=30,
        is_published=True,
        created_at=now - timedelta(days=9),
    )
    mat_sec = LearningMaterial(
        module_id=mod3.id,
        lo_id=lo3.id,
        title="Tài liệu Bảo mật JWT & SQL Injection",
        material_type="DOCUMENT",
        file_url="https://example.org/it4409/security-notes.md",
        is_mandatory=False,
        est_duration_minutes=20,
        is_published=True,
        created_at=now - timedelta(days=4),
    )
    db.add_all([mat_pdf, mat_vid, mat_react, mat_sec])
    await db.flush()

    all_mats = [mat_pdf, mat_vid, mat_react, mat_sec]
    # SV1..SV3 high progress (3-4/4), SV4 medium (2/4), SV5 low (<30% -> 0/4) for At-Risk list
    progress_counts = [4, 4, 3, 2, 0]
    for stu, count in zip(students, progress_counts):
        for mat in all_mats[:count]:
            await db.execute(
                text(
                    """
                    INSERT INTO learning.student_material_progress
                        (user_id, material_id, is_completed, completed_at, total_time_spent_secs)
                    VALUES (:uid, :mid, TRUE, :cat, 900)
                    ON CONFLICT (user_id, material_id) DO NOTHING
                    """
                ),
                {"uid": stu.id, "mid": mat.id, "cat": now - timedelta(days=3)},
            )

    cp1 = MaterialCheckpoint(
        material_id=mat_pdf.id,
        lo_id=lo1.id,
        section_index=1,
        question_text="Phương thức HTTP nào đảm bảo tính Idempotent khi gọi lặp lại?",
        question_type="MULTIPLE_CHOICE",
        options={"A": "POST", "B": "PUT", "C": "CONNECT", "D": "PATCH"},
        correct_option="B",
        expected_concept="PUT là idempotent theo chuẩn HTTP",
        bloom_level="UNDERSTAND",
        source_citation="Trang 1: Idempotent HTTP Methods",
        is_blocking=True,
        time_limit_seconds=15,
        rewind_seconds=0,
    )
    cp2 = MaterialCheckpoint(
        material_id=mat_react.id,
        lo_id=lo2.id,
        section_index=1,
        question_text="Hook nào dùng để ghi nhớ hàm callback tránh re-render con không cần thiết?",
        question_type="MULTIPLE_CHOICE",
        options={"A": "useEffect", "B": "useCallback", "C": "useRef", "D": "useId"},
        correct_option="B",
        expected_concept="useCallback memoize hàm callback",
        bloom_level="REMEMBER",
        is_blocking=True,
        time_limit_seconds=15,
        rewind_seconds=0,
    )
    cp3 = MaterialCheckpoint(
        material_id=mat_sec.id,
        lo_id=lo3.id,
        section_index=1,
        question_text="Cách phòng chống SQL Injection hiệu quả nhất ở tầng truy vấn là gì?",
        question_type="MULTIPLE_CHOICE",
        options={"A": "Nối chuỗi", "B": "Parameterized Queries", "C": "Ẩn lỗi", "D": "Dùng GET"},
        correct_option="B",
        expected_concept="Prepared statements / Parameterized Queries",
        bloom_level="APPLY",
        is_blocking=False,
        time_limit_seconds=15,
        rewind_seconds=0,
    )
    db.add_all([cp1, cp2, cp3])
    await db.flush()

    # Checkpoint attempts: SV1-2 pass first try, SV3-4 retry, SV5 fail -> Green/Yellow/Red signals
    cp_matrix = [
        (students[0], cp1, "B", True, 1),
        (students[1], cp1, "B", True, 1),
        (students[2], cp1, "B", True, 2),
        (students[3], cp1, "A", False, 2),
        (students[4], cp1, "A", False, 3),
        (students[0], cp2, "B", True, 1),
        (students[1], cp2, "B", True, 1),
        (students[2], cp2, "B", True, 2),
        (students[3], cp2, "B", True, 2),
        (students[0], cp3, "B", True, 1),
        (students[2], cp3, "A", False, 2),
        (students[4], cp3, "A", False, 2),
    ]
    for stu, cp, opt, ok, cnt in cp_matrix:
        db.add(
            StudentCheckpointAttempt(
                user_id=stu.id,
                checkpoint_id=cp.id,
                selected_option=opt,
                is_correct=ok,
                attempt_count=cnt,
                passed_at=(now - timedelta(days=2)) if ok else None,
                updated_at=now - timedelta(days=2),
            )
        )

    ex = SocraticExercise(
        material_id=mat_pdf.id,
        section_index=1,
        lo_id=lo1.id,
        bloom_level="UNDERSTAND",
        is_required=True,
        revision=1,
        question_text="Giải thích vì sao POST không idempotent còn PUT thì có, kèm ví dụ thực tế.",
        criteria=[
            {"id": "c1", "label": "Định nghĩa Idempotent", "description": "Nêu đúng khái niệm lặp lại request", "hint": "Kết quả trạng thái server sau N lần gọi."},
            {"id": "c2", "label": "Phân biệt POST vs PUT", "description": "Nêu ví dụ tạo mới vs cập nhật toàn phần", "hint": "POST tạo bản ghi mới mỗi lần."},
        ],
        created_by=teacher.id,
    )
    db.add(ex)
    await db.flush()

    # Socratic closed sessions (VERY_CONFIDENT & GUESSING) for Heatmap Socratic signal
    for stu, conf in [(students[0], "VERY_CONFIDENT"), (students[2], "GUESSING"), (students[4], "GUESSING")]:
        sess = SocraticSession(
            user_id=stu.id,
            material_id=mat_pdf.id,
            section_index=1,
            exercise_id=ex.id,
            exercise_revision=1,
            source_revision="seed-rev-1",
            mode="ASSIGNED",
            prompt_snapshot={"question_text": ex.question_text, "criteria": ex.criteria},
            state="CLOSED",
            confidence_level=conf,
            created_at=now - timedelta(days=2, minutes=10),
            closed_at=now - timedelta(days=2),
        )
        db.add(sess)
        await db.flush()
        for t_idx in (1, 2, 3):
            db.add(
                SocraticTurn(
                    session_id=sess.id,
                    turn_index=t_idx,
                    request_id=uuid.uuid4(),
                    student_message=f"Lượt {t_idx}: PUT cập nhật tài nguyên tại URI xác định nên gọi nhiều lần vẫn ra cùng trạng thái.",
                    submitted_at=now - timedelta(days=2, minutes=9 - t_idx),
                    response_text="Nhận xét Socratic: Bạn đã nắm được trọng tâm về tính idempotent.",
                    criterion_observations=[
                        {"criterion_id": "c1", "status": "demonstrated" if conf == "VERY_CONFIDENT" else "partial"},
                        {"criterion_id": "c2", "status": "demonstrated" if t_idx == 3 else "partial"},
                    ],
                    feedback_status="ready",
                    feedback_started_at=now - timedelta(days=2, minutes=9 - t_idx),
                    responded_at=now - timedelta(days=2, minutes=8 - t_idx),
                )
            )


async def persist_tv2_diagnostics(db, course_id) -> None:
    """Compute and persist initial class diagnostics snapshot for Heatmap."""
    await DiagnosticAggregationService(db).compute_and_persist(course_id, persist=True)
