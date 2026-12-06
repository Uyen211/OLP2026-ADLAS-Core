# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Idempotent P0 Demo Data Seeder for ADLAS (IT301 Ch.4 Sorting Vertical Slice).

Run inside adlas-backend container or local backend environment:
    python scripts/seed_demo.py --profile p0 --assets-dir /tmp/olp_assets
"""

from __future__ import annotations

import argparse
import asyncio
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
import uuid
import zipfile

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
for _p in (REPO_ROOT, BACKEND_DIR):
    if os.path.isdir(_p) and _p not in sys.path:
        sys.path.insert(0, _p)

from sqlalchemy import select, text
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import hash_password
from app.modules.analytics.heatmap_service import DiagnosticAggregationService
from app.modules.assessment.models import (
    Assignment,
    AssignmentSubmission,
    IntegrityPledge,
    Rubric,
    RubricCriteria,
    SubmissionArtifact,
    SubmissionSummary,
    VivaTranscript,
)
from app.modules.attendance.services.attendance_common import sync_attendance_grade
from app.modules.course.enums import BloomLevel, ContextualRole, CourseStatus, EnrollmentStatus
from app.modules.course.models import Course, CourseEnrollment, LearningObjective
from app.modules.examination.enums import GradeReleasePolicy, QuestionType, QuizStatus, SecurityMode, SubmissionStatus
from app.modules.examination.models import Question, QuestionBank, QuestionFolder, Quiz, QuizAttemptQuestion, QuizQuestion, QuizSubmission
from app.modules.gradebook.models import (
    CourseGradebookCategory,
    Grade,
    GradeAuditLog,
    GradebookColumn,
    GradebookGroup,
)
from app.modules.gradebook.service import GradebookService
from app.modules.learning.models import (
    LearningMaterial,
    LearningModule,
    MaterialCheckpoint,
    SocraticExercise,
    SocraticSession,
    SocraticTurn,
    StudentCheckpointAttempt,
)
from app.modules.learning.tutor_index_cli import run as run_tutor_index
from app.modules.system.models import User
from app.modules.assessment.models import (
    AssignmentMilestone,
    GroupJoinRequest,
    GroupLeaderNomination,
    GroupMember,
    PeerReview,
    ProjectTopic,
    StudentGroup,
    VivaMemberSession,
)
from app.modules.course.announcement_service import CourseAnnouncement
from app.modules.system.models import UserNotification

OLP_NS = uuid.UUID("a47ac10b-58cc-4372-a567-0e02b2c3d479")
DEFAULT_ANCHOR = datetime(2026, 12, 5, 0, 0, tzinfo=timezone.utc)
DEMO_PASS = "OlpDemo2026!"


def oid(key: str) -> uuid.UUID:
    return uuid.uuid5(OLP_NS, f"adlas-olp-p0:{key}")


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def upload_dir_root() -> Path:
    return Path(os.getenv("UPLOAD_DIR") or settings.UPLOAD_DIR)


def copy_to_upload_materials(src: Path, key_slug: str) -> tuple[str, bool]:
    mat_dir = upload_dir_root() / "materials"
    mat_dir.mkdir(parents=True, exist_ok=True)
    # Deterministic prefix per fixture so re-runs do not duplicate files
    det_uuid = oid(f"file:{key_slug}")
    safe_name = f"{det_uuid}-{src.name}"
    dest = mat_dir / safe_name
    changed = not dest.exists() or sha256_file(dest) != sha256_file(src)
    if changed:
        shutil.copy2(src, dest)
    return f"materials/{safe_name}", changed


def copy_to_upload_submissions(src: Path, sub_id: uuid.UUID) -> tuple[str, int, str]:
    sub_dir = upload_dir_root() / "submissions" / str(sub_id)
    sub_dir.mkdir(parents=True, exist_ok=True)
    dest = sub_dir / src.name
    if not dest.exists():
        shutil.copy2(src, dest)
    raw = dest.read_bytes()
    return f"submissions/{sub_id}/{src.name}", len(raw), hashlib.sha256(raw).hexdigest()


async def seed_submission_artifact(db, submission, source, media_type):
    artifact_id = p1id(f"sample-artifact:{submission.id}")
    if await db.get(SubmissionArtifact, artifact_id) is None:
        storage_key, size, checksum = copy_to_upload_submissions(source, submission.id)
        submission.file_url = storage_key
        db.add(SubmissionArtifact(
            id=artifact_id, submission_id=submission.id, artifact_type="FILE",
            storage_key=storage_key, original_name=source.name, media_type=media_type,
            byte_size=size, sha256_checksum=checksum, scan_status="CLEAN",
            created_at=submission.submitted_at,
        ))


async def seed_sorting_revision(db, original, source, revision_path, submitted_at):
    revision_id = oid(f"sub-v2:{original.id}")
    if await db.get(AssignmentSubmission, revision_id) is not None:
        return
    with zipfile.ZipFile(source) as first, zipfile.ZipFile(revision_path, "w", zipfile.ZIP_DEFLATED) as second:
        for entry in first.infolist():
            contents = first.read(entry)
            if Path(entry.filename).name == "test_sorting.py":
                contents += (
                    b"\n\ndef test_nearly_sorted_input():\n"
                    b"    values = [1, 2, 3, 5, 4, 6, 7, 8]\n"
                    b"    for sort in (merge_sort, quick_sort):\n"
                    b"        assert sort(values) == list(range(1, 9))\n"
                    b"        assert values == [1, 2, 3, 5, 4, 6, 7, 8]\n"
                )
            second.writestr(entry, contents)
    revision = AssignmentSubmission(
        id=revision_id, assignment_id=original.assignment_id, user_id=original.user_id,
        version=2, rubric_version=original.rubric_version, project_title=original.project_title,
        comments="Bản nộp mô phỏng v2 bổ sung test mảng gần có thứ tự và kiểm tra đầu vào không bị thay đổi.",
        ai_disclosure_data=original.ai_disclosure_data, self_contribution_pct=original.self_contribution_pct,
        is_pledge_signed=True, submitted_at=submitted_at, status="PENDING_VIVA",
    )
    db.add(revision)
    await db.flush()
    await seed_submission_artifact(db, revision, revision_path, "application/zip")


# Section numbers are one-based and follow the material reader's extracted sections.
DOCUMENT_CHECKPOINTS = (
    ("IT301", "ch4:pptx", "LO2", (
        (8, "Khi trộn [1, 4] với [2, 3], sau khi lấy 1 thì lấy phần tử nào và vì sao?", "Lấy 2 vì đó là đầu nhỏ hơn của hai dãy còn lại.", "Lấy 4 vì phải lấy hết dãy trái.", "Lấy 3 vì đó là phần tử cuối dãy phải."),
        (9, "Với pivot 3 trong [4, 1, 3, 2], vùng nào không cần gọi đệ quy để sắp xếp tiếp?", "Vùng bằng pivot, chứa [3].", "Vùng nhỏ hơn, chứa [1, 2].", "Vùng lớn hơn luôn bỏ qua, dù chứa nhiều khóa."),
        (10, "Khi trộn ổn định các bản ghi (2,A), (1,B), (2,C), A và C xuất hiện theo thứ tự nào?", "A trước C vì khi hai khóa bằng nhau, ưu tiên phần tử từ nửa trái.", "C trước A vì chọn nửa phải trước khi gặp khóa bằng.", "Thứ tự A và C không ảnh hưởng đến tính ổn định."),
    )),
    ("IT301", "ch4:docx", "LO3", (
        (7, "Vì sao Merge Sort trả về ngay khi danh sách chỉ còn một phần tử?", "Danh sách đó đã có thứ tự, và không tách nữa giúp đệ quy dừng.", "Để dành phần tử duy nhất làm pivot cho lần trộn.", "Để tránh so sánh phần tử đó với các nửa khác khi trộn."),
        (8, "Với đầu vào gồm toàn khóa bằng pivot, phân hoạch ba vùng giúp Quick Sort dừng ra sao?", "Toàn bộ phần tử vào vùng bằng, hai vùng cần gọi đệ quy đều rỗng.", "Dồn các khóa bằng vào hai vùng để luôn chia chính xác một nửa.", "Giữ nguyên đầu vào rồi chạy lại với chính pivot đó."),
        (9, "Khi so số phép so sánh của hai thuật toán, cần giữ điều kiện nào giống nhau?", "Dùng cùng các bộ đầu vào và cùng quy ước ghi nhận một phép so sánh khóa.", "Chỉ cần chạy hai thuật toán cùng số lần, có thể đổi bộ dữ liệu.", "Dùng đầu vào đã sắp cho Merge Sort và đầu vào ngẫu nhiên cho Quick Sort."),
    )),
    ("IT301", "ch5-hashing-slides.pptx", "LO4", (
        (5, "Bảng 5 ô dùng h(k) = k mod 5. Vì sao 1 và 11 gây xung đột?", "Cả hai khóa đều có số dư 1 khi chia cho 5.", "Hai khóa có chữ số cuối giống nhau nên luôn xung đột với mọi hàm băm.", "11 lớn hơn kích thước mảng nên được ghi đè lên vị trí 1."),
        (8, "Sau khi xóa 6, vì sao phải đánh dấu ô 2 là đã xóa thay vì chưa từng dùng?", "Tìm 11 cần tiếp tục dò qua ô 2 để gặp khóa ở ô 3.", "Để ngăn mọi khóa khác sử dụng lại ô 2.", "Vì 11 đã được đưa về ô băm ngay khi xóa 6."),
        (9, "Khi bảng dò tuyến tính có cụm ô liên tiếp dài hơn, điều gì xảy ra với một lần tìm khóa vắng?", "Có thể phải dò qua nhiều ô hơn trước khi gặp ô chưa từng sử dụng.", "Dừng được ở ngay ô đã có một khóa khác.", "Số bước dò luôn bằng hệ số tải làm tròn xuống."),
    )),
    ("IT301", "ch6-bst-notes.md", "LO3", (
        (2, "Trong BST không có khóa trùng, khóa đang tìm nhỏ hơn gốc thì tiếp tục ở đâu?", "Chỉ cần tìm trong cây con trái.", "Phải tìm trong cây con phải trước.", "Luôn tìm cả hai cây con vì khóa chưa xuất hiện ở gốc."),
        (3, "Khi xóa nút có hai con bằng khóa kế tiếp theo thứ tự tăng, lấy khóa thay thế ở đâu?", "Nút nhỏ nhất trong cây con phải.", "Nút nhỏ nhất trong toàn bộ cây.", "Nút lớn nhất trong cây con phải."),
        (4, "Duyệt theo thứ tự nào để xuất khóa của BST từ nhỏ đến lớn?", "Trái, gốc, phải.", "Gốc, trái, phải.", "Trái, phải, gốc."),
    )),
    ("IT201", "py-ch4-lists-loops.pptx", "LO2", (
        (5, "Với scores = [6, 8, 5, 9], scores[-1] trả về giá trị nào?", "9, giá trị ở cuối danh sách.", "6, vì chỉ số âm được đổi thành 0.", "5, vì chỉ số -1 bỏ qua phần tử cuối."),
        (9, "Bộ lọc giữ điểm từ 5 trở lên trả về gì khi đầu vào là [0, 5, 5, 10]?", "[5, 5, 10], giữ cả hai điểm đúng ngưỡng.", "[10], vì chỉ giữ điểm lớn hơn 5.", "[5, 10], vì lọc điểm đồng thời loại trùng."),
        (10, "Đầu vào [] phải cho kết quả nào nếu hàm chỉ lọc mà không tính tỷ lệ?", "[] vì không có giá trị nào để duyệt.", "[0] để thể hiện không có điểm đạt.", "Lỗi chia cho 0, kể cả khi hàm không thực hiện phép chia."),
    )),
    ("IT201", "py-ch5-conditionals.md", "LO2", (
        (2, "Hai nhánh if và elif đều có điều kiện đúng. Nhánh nào chạy trong chuỗi này?", "Chỉ nhánh đúng đầu tiên chạy.", "Cả hai chạy rồi mới bỏ qua else.", "Chỉ nhánh elif chạy vì nó đứng sau."),
        (3, "Điều kiện nào chỉ nhận điểm từ 0 đến 10, kể cả hai đầu mút?", "score >= 0 and score <= 10", "score >= 0 or score <= 10", "score > 0 and score < 10"),
    )),
    ("IT401", "git-ch5-collab.pptx", "LO3", (
        (5, "PR sửa hàm tổng điểm nhưng lỗi với danh sách rỗng. Reviewer cần thông tin nào để tái hiện?", "Đầu vào rỗng, lệnh chạy test và hành vi mong đợi.", "Chỉ tên nhánh và số dòng người viết sửa.", "Danh sách người tham gia dự án và ngày mở PR."),
        (6, "Nhận xét nào hữu ích nhất khi thấy dữ liệu rỗng làm chương trình lỗi?", "Nêu đầu vào gây lỗi, kết quả cần đạt và yêu cầu một test hồi quy.", "Yêu cầu viết lại toàn bộ chức năng mà không kèm ví dụ.", "Chấp thuận vì bộ test cũ chạy thành công trên dữ liệu có phần tử."),
        (7, "Sau khi tác giả sửa theo review, nên kiểm tra gì trước khi merge?", "Đọc diff mới, kiểm tra CI và xác nhận nhận xét quan trọng đã được xử lý.", "Chỉ kiểm tra PR đã có thêm commit.", "Đổi tên nhánh và coi mọi nhận xét đã được xử lý."),
    )),
    ("IT401", "git-ch5-workflow.md", "LO3", (
        (2, "Commit bổ sung ca kiểm thử danh sách rỗng, không đổi hành vi. Thông điệp nào mô tả đúng phạm vi?", "test: thêm ca kiểm thử danh sách rỗng", "feat: thay đổi cách tính tổng điểm", "fix: sửa toàn bộ lỗi xử lý dữ liệu"),
        (3, "PR bổ sung xử lý danh sách rỗng. Kiểm tra nào giúp giới hạn phạm vi thay đổi?", "Đối chiếu mô tả với diff và chạy ca rỗng cùng các ca thông thường.", "Chỉ đọc tên nhánh để biết thay đổi nào được phép.", "Chạy duy nhất ca rỗng rồi bỏ qua các hành vi cũ."),
    )),
)


async def seed_document_checkpoints(db, course_code, objectives, anchor, *, p0=False):
    for code, material_key, lo_code, questions in DOCUMENT_CHECKPOINTS:
        is_p0 = material_key.startswith("ch4:")
        if code != course_code or p0 != is_p0:
            continue
        material_id = (
            oid(f"mat:{code}:{material_key}")
            if is_p0 else p1id(f"mat:{code}:{material_key}")
        )
        for section, question, correct, distractor_one, distractor_two in questions:
            checkpoint_id = p1id(f"doc-checkpoint:{code}:{material_key}:{section}")
            if await db.get(MaterialCheckpoint, checkpoint_id) is None:
                options = [correct, distractor_one, distractor_two]
                offset = section % len(options)
                options = options[offset:] + options[:offset]
                option_map = dict(zip("ABC", options))
                db.add(MaterialCheckpoint(
                    id=checkpoint_id, material_id=material_id, lo_id=objectives[lo_code].id,
                    section_index=section, question_text=question, question_type="MULTIPLE_CHOICE",
                    options=option_map, correct_option=next(key for key, label in option_map.items() if label == correct),
                    bloom_level="APPLY", is_blocking=False, created_at=anchor - timedelta(days=10),
                ))
    await db.flush()


async def seed_p0(assets_dir: Path, anchor: datetime) -> dict:
    transformed = assets_dir / "transformed" / "it301"
    synthetic = assets_dir / "synthetic"
    synthetic.mkdir(parents=True, exist_ok=True)
    for repo_name, zip_name in [("it301-sorting", "it301-sorting-sv06.zip"), ("it401-team-project", "it401-team-project.zip")]:
        zpath = synthetic / zip_name
        rdir = assets_dir / "repositories" / repo_name
        license_entry = f"{repo_name}/LICENSE"
        if zpath.is_file():
            with zipfile.ZipFile(zpath) as archive:
                has_license = license_entry in archive.namelist()
        else:
            has_license = False
        if not has_license and rdir.is_dir():
            with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as zf:
                for f in sorted(rdir.rglob("*")):
                    if f.is_file():
                        zf.write(f, arcname=f"{repo_name}/{f.relative_to(rdir).as_posix()}")

    required_files = [
        transformed / "ods-ch11-sorting.pdf",
        transformed / "ch4-sorting-slides.pptx",
        transformed / "ch4-merge-sort-lab.docx",
        transformed / "ch4-sorting-notes.md",
        transformed / "15_Sorting_Algorithms_in_6_Minutes.webm",
        synthetic / "it301-sorting-sv06.zip",
    ]
    for rf in required_files:
        if not rf.is_file():
            raise FileNotFoundError(f"Missing required P0 asset: {rf}")

    async with AsyncSessionLocal() as db:
        # Single-writer advisory lock
        await db.execute(text("SELECT pg_advisory_xact_lock(hashtext('seed_olp_demo_p0'))"))

        # 1. Users (1 Admin + 1 Lecturer + 5 Students Personas A-E)
        pw_hash = hash_password(DEMO_PASS)
        users_spec = [
            ("olp.admin@example.com", "OLP-ADMIN01", "Quản trị viên Hệ thống ADLAS", "ADMIN"),
            ("olp.gv01@example.com", "OLP-GV01", "TS. Trần Quang Minh", "TEACHER"),
            ("olp.sv01@example.com", "OLP-SV001", "Nguyễn Minh Khôi", "USER"),
            ("olp.sv06@example.com", "OLP-SV006", "Trần Thảo Vy", "USER"),
            ("olp.sv11@example.com", "OLP-SV011", "Lê Quốc Bảo", "USER"),
            ("olp.sv15@example.com", "OLP-SV015", "Phạm Ngọc Hân", "USER"),
            ("olp.sv20@example.com", "OLP-SV020", "Hoàng Gia Huy", "USER"),
        ]
        user_objs: dict[str, User] = {}
        for email, code, name, role in users_spec:
            u = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
            if u is None:
                u = User(
                    id=oid(f"user:{email}"),
                    email=email,
                    user_code=code,
                    full_name=name,
                    password_hash=pw_hash,
                    system_role=role,
                    is_active=True,
                )
                db.add(u)
                await db.flush()
            user_objs[code] = u

        teacher = user_objs["OLP-GV01"]
        students = [user_objs[f"OLP-SV{n:03d}"] for n in (1, 6, 11, 15, 20)]

        # 2. Course IT301 (trigger auto-creates 4 gradebook categories)
        course = (await db.execute(select(Course).where(Course.course_code == "IT301", Course.section_code == "OLP01"))).scalar_one_or_none()
        if course is None:
            course = Course(
                id=oid("course:IT301:OLP01"),
                course_code="IT301",
                section_code="OLP01",
                name="Cấu trúc dữ liệu và giải thuật",
                semester="HK1-2026-2027",
                credits=4,
                grading_scheme="SCALE_10",
                start_date=(anchor - timedelta(days=45)).date(),
                end_date=(anchor + timedelta(days=75)).date(),
                syllabus_text=(
                    "<h2>Nội dung đề cương</h2><p>Học phần dành cho sinh viên đã biết viết hàm, vòng lặp và kiểm thử chương trình nhỏ. Người học chọn cấu trúc dữ liệu dựa trên thao tác cần tối ưu và kiểm chứng lựa chọn bằng phân tích Big-O và kết quả thực nghiệm.</p>"
                    "<p>Tám chương lần lượt đi từ nhập môn và độ phức tạp, danh sách, ngăn xếp và hàng đợi, sắp xếp, bảng băm, cây tìm kiếm, đồ thị đến đồ án và bảo vệ. Trong chương Sắp xếp, sinh viên so sánh Merge Sort và Quick Sort trên mảng ngẫu nhiên, mảng gần có thứ tự và dữ liệu có khóa trùng.</p>"
                    "<h2>Phương pháp và đánh giá</h2><p>Chuyên cần và tiến độ học chiếm 10%; bài tập thực hành 20%; giữa kỳ 25%; cuối kỳ 45%. Sản phẩm thực hành gồm mã nguồn, ca kiểm thử và giải thích lựa chọn. Phiên Viva đánh giá khả năng bảo vệ kết quả dựa trên bài nộp.</p>"
                ),
                join_code="OLP301",
                is_enrollment_open=True,
                is_template=False,
                status=CourseStatus.PUBLISHED.value,
                created_by=teacher.id,
            )
            db.add(course)
            await db.flush()

        # 3. Enrollments
        for acc, crole in [(teacher, ContextualRole.INSTRUCTOR.value)] + [(s, ContextualRole.STUDENT.value) for s in students]:
            enr = (await db.execute(
                select(CourseEnrollment).where(CourseEnrollment.course_id == course.id, CourseEnrollment.user_id == acc.id)
            )).scalar_one_or_none()
            if enr is None:
                db.add(CourseEnrollment(
                    id=oid(f"enroll:{course.id}:{acc.id}"),
                    course_id=course.id,
                    user_id=acc.id,
                    contextual_role=crole,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                    enrolled_at=anchor - timedelta(days=42),
                ))
        await db.flush()

        # 4. Learning Objectives (LO1-LO6)
        lo_defs = [
            ("LO1", "Giải thích nguyên lý các cấu trúc dữ liệu tuyến tính, cây, bảng băm và đồ thị", BloomLevel.UNDERSTAND.value, 1),
            ("LO2", "Phân tích độ phức tạp thời gian và bộ nhớ bằng Big-O. Dùng số phép so sánh trên mảng ngẫu nhiên, đã có thứ tự và có khóa trùng để giải thích sự khác nhau giữa kết quả thực nghiệm và trường hợp xấu nhất.", BloomLevel.ANALYZE.value, 2),
            ("LO3", "Cài đặt và kiểm tra cấu trúc dữ liệu và thuật toán bằng Python/C++. Chứng minh tính đúng trên đầu vào rỗng, ca thông thường và ca có dữ liệu trùng bằng các phép kiểm tra có kết quả dự kiến.", BloomLevel.APPLY.value, 3),
            ("LO4", "Lựa chọn cấu trúc dữ liệu và thuật toán tối ưu cho bài toán thực tế", BloomLevel.EVALUATE.value, 4),
            ("LO5", "Viết kiểm thử đơn vị (unit test) và đo đạc hiệu năng thực nghiệm", BloomLevel.APPLY.value, 5),
            ("LO6", "Giải thích, phản biện và bảo vệ thiết kế thuật toán trong phiên vấn đáp Viva", BloomLevel.CREATE.value, 6),
        ]
        los: dict[str, LearningObjective] = {}
        for code, desc, bloom, idx in lo_defs:
            lo = (await db.execute(
                select(LearningObjective).where(LearningObjective.course_id == course.id, LearningObjective.code == code)
            )).scalar_one_or_none()
            if lo is None:
                lo = LearningObjective(
                    id=oid(f"lo:{course.id}:{code}"),
                    course_id=course.id,
                    code=code,
                    description=desc,
                    bloom_level=bloom,
                    order_index=idx,
                )
                db.add(lo)
                await db.flush()
            los[code] = lo

        # 5. Module Ch.4: Sorting Algorithms
        mod4 = (await db.execute(
            select(LearningModule).where(LearningModule.course_id == course.id, LearningModule.order_index == 4)
        )).scalar_one_or_none()
        if mod4 is None:
            mod4 = LearningModule(
                id=oid("mod:IT301:ch4"),
                course_id=course.id,
                title="Chương 4: Thuật toán Sắp xếp (Sorting Algorithms)",
                order_index=4,
                is_published=True,
                created_at=anchor - timedelta(days=20),
            )
            db.add(mod4)
            await db.flush()

        # 6. Upload & Seed 5 P0 Materials
        mats_spec = [
            ("pdf", "Giáo trình Ch.11: Sorting Algorithms (Open Data Structures)", "PDF", transformed / "ods-ch11-sorting.pdf", "LO2", 45),
            ("pptx", "Slide Chương 4: Thuật toán Sắp xếp & Độ phức tạp", "SLIDE", transformed / "ch4-sorting-slides.pptx", "LO2", 25),
            ("docx", "Hướng dẫn Thực hành: Merge Sort & Quick Sort", "DOCUMENT", transformed / "ch4-merge-sort-lab.docx", "LO3", 30),
            ("md", "Ghi chú Chương 4: Merge Sort, Quick Sort & Tính ổn định", "DOCUMENT", transformed / "ch4-sorting-notes.md", "LO4", 20),
            ("webm", "Video: 15 Sorting Algorithms in 6 Minutes (Timo Bingmann)", "VIDEO", transformed / "15_Sorting_Algorithms_in_6_Minutes.webm", "LO2", 6),
        ]
        mat_objs: dict[str, LearningMaterial] = {}
        for key, title, mtype, src_path, lo_code, mins in mats_spec:
            mat_id = oid(f"mat:IT301:ch4:{key}")
            mat = await db.get(LearningMaterial, mat_id)
            file_url, changed = copy_to_upload_materials(src_path, f"it301-ch4-{key}")
            if mat is None:
                mat = LearningMaterial(
                    id=mat_id,
                    module_id=mod4.id,
                    lo_id=los[lo_code].id,
                    title=title,
                    material_type=mtype,
                    file_url=file_url,
                    is_mandatory=True,
                    est_duration_minutes=mins,
                    is_published=True,
                    created_at=anchor - timedelta(days=20),
                )
                db.add(mat)
                await db.flush()
            elif changed or mat.file_url != file_url:
                mat.file_url = file_url
                mat.sections_cache = None
            mat_objs[key] = mat

        await seed_document_checkpoints(db, "IT301", los, anchor, p0=True)

        # 7. Video Checkpoints (4 checkpoints within 349.621s WebM)
        cp_defs = [
            (1, 25, "LO2", "REMEMBER", "Thuật toán Selection Sort có độ phức tạp thời gian trường hợp xấu nhất là bao nhiêu?",
             {"A": "O(n)", "B": "O(n log n)", "C": "O(n^2)", "D": "O(log n)"}, "C"),
            (2, 95, "LO2", "ANALYZE", "Vì sao Merge Sort giữ được độ phức tạp O(n log n) ngay cả trên mảng đã sắp xếp ngược?",
             {"A": "Luôn chia đôi mảng làm 2 nửa đều nhau ở mỗi tầng đệ quy", "B": "Dùng pivot ngẫu nhiên", "C": "Không cần bộ nhớ phụ", "D": "Dùng vòng lặp đơn"}, "A"),
            (3, 165, "LO4", "EVALUATE", "Trong các thuật toán minh họa, thuật toán nào đạt O(n log n) tại chỗ (in-place, O(1) bộ nhớ phụ)?",
             {"A": "Merge Sort", "B": "Heap Sort", "C": "Counting Sort", "D": "Radix Sort"}, "B"),
            (4, 285, "LO2", "UNDERSTAND", "Bogo Sort ở cuối video minh họa độ phức tạp kỳ vọng như thế nào?",
             {"A": "O(n log n)", "B": "O(n^2)", "C": "O((n+1)!)", "D": "O(n)"}, "C"),
        ]
        cp_objs: list[MaterialCheckpoint] = []
        for idx, sec, lo_code, bloom, qtxt, opts, corr in cp_defs:
            cp_id = oid(f"cp:IT301:vid:{idx}")
            cp = await db.get(MaterialCheckpoint, cp_id)
            if cp is None:
                cp = MaterialCheckpoint(
                    id=cp_id,
                    material_id=mat_objs["webm"].id,
                    lo_id=los[lo_code].id,
                    stop_time_seconds=sec,
                    question_text=qtxt,
                    question_type="MULTIPLE_CHOICE",
                    options=opts,
                    correct_option=corr,
                    bloom_level=bloom,
                    is_blocking=True,
                    time_limit_seconds=20,
                    rewind_seconds=15,
                    created_at=anchor - timedelta(days=19),
                )
                db.add(cp)
                await db.flush()
            cp_objs.append(cp)

        # Student progress & checkpoint attempts (Persona A-E differentiation)
        # SV001(A): 4/4 pass; SV006(B): 4/4 pass; SV011(C): 3/4 pass; SV015(D): fail then pass; SV020(E): 1/4 pass
        attempt_matrix = [
            (students[0], [True, True, True, True], 1),
            (students[1], [True, True, True, True], 1),
            (students[2], [True, True, False, True], 2),
            (students[3], [True, False, True, True], 2),
            (students[4], [True, False, False, False], 3),
        ]
        for stu, flags, tries in attempt_matrix:
            for mk in ("pdf", "pptx", "docx", "md", "webm"):
                await db.execute(
                    text("""
                        INSERT INTO learning.student_material_progress (user_id, material_id, is_completed, completed_at, total_time_spent_secs)
                        VALUES (:uid, :mid, TRUE, :cat, 600)
                        ON CONFLICT (user_id, material_id) DO NOTHING
                    """),
                    {"uid": stu.id, "mid": mat_objs[mk].id, "cat": anchor - timedelta(days=15)},
                )
            for cp, ok in zip(cp_objs, flags):
                exists_att = (await db.execute(
                    select(StudentCheckpointAttempt).where(
                        StudentCheckpointAttempt.user_id == stu.id,
                        StudentCheckpointAttempt.checkpoint_id == cp.id,
                    )
                )).scalar_one_or_none()
                if exists_att is None:
                    db.add(StudentCheckpointAttempt(
                        id=oid(f"cp_att:{stu.id}:{cp.id}"),
                        user_id=stu.id,
                        checkpoint_id=cp.id,
                        selected_option=cp.correct_option if ok else "D",
                        is_correct=ok,
                        attempt_count=tries,
                        passed_at=(anchor - timedelta(days=14)) if ok else None,
                        updated_at=anchor - timedelta(days=14),
                    ))
        await db.flush()

        # 8. Socratic Exercise (3-turn closed session for SV015 Improving Learner)
        ex_id = oid("socratic:IT301:ch4")
        ex = await db.get(SocraticExercise, ex_id)
        if ex is None:
            ex = SocraticExercise(
                id=ex_id,
                material_id=mat_objs["md"].id,
                section_index=1,
                lo_id=los["LO4"].id,
                bloom_level="EVALUATE",
                is_required=True,
                revision=1,
                question_text="Giải thích vì sao Merge Sort đảm bảo tính ổn định (stability) còn Quick Sort chuẩn thì không, và khi nào cần ưu tiên Merge Sort?",
                criteria=[
                    {"id": "c1", "label": "Điều kiện ổn định trong merge()", "description": "So sánh left[i] <= right[j] ưu tiên phần tử trái"},
                    {"id": "c2", "label": "Đánh đổi bộ nhớ & ứng dụng", "description": "Merge Sort tốn O(n) RAM nhưng ổn định cho sắp xếp nhiều khóa"},
                ],
                created_by=teacher.id,
            )
            db.add(ex)
            await db.flush()

        sess_id = oid(f"soc_sess:{students[3].id}:{ex.id}")
        if await db.get(SocraticSession, sess_id) is None:
            sess = SocraticSession(
                id=sess_id,
                user_id=students[3].id,
                material_id=mat_objs["md"].id,
                section_index=1,
                exercise_id=ex.id,
                exercise_revision=1,
                source_revision="p0-rev-1",
                mode="ASSIGNED",
                prompt_snapshot={"question_text": ex.question_text, "criteria": ex.criteria},
                state="CLOSED",
                confidence_level="VERY_CONFIDENT",
                created_at=anchor - timedelta(days=13, minutes=15),
                closed_at=anchor - timedelta(days=13),
            )
            db.add(sess)
            await db.flush()
            for t_idx in (1, 2, 3):
                db.add(SocraticTurn(
                    id=oid(f"soc_turn:{sess.id}:{t_idx}"),
                    session_id=sess.id,
                    turn_index=t_idx,
                    request_id=oid(f"soc_req:{sess.id}:{t_idx}"),
                    student_message=f"Lượt {t_idx}: Trong hàm merge(), ta dùng dấu <= khi lấy phần tử bên trái nên giữ nguyên thứ tự gốc của các bản ghi cùng khóa.",
                    submitted_at=anchor - timedelta(days=13, minutes=10 - t_idx),
                    response_text="Nhận xét Socratic: Chính xác về điều kiện <= giúp duy trì tính ổn định.",
                    criterion_observations=[
                        {"criterion_id": "c1", "status": "demonstrated"},
                        {"criterion_id": "c2", "status": "demonstrated" if t_idx == 3 else "partial"},
                    ],
                    feedback_status="ready",
                    feedback_started_at=anchor - timedelta(days=13, minutes=10 - t_idx),
                    responded_at=anchor - timedelta(days=13, minutes=9 - t_idx),
                ))

        # 9. Examination: Question Bank + 10 Questions + 1 Quiz + 5 Attempts
        bank_id = oid("qbank:IT301")
        bank = await db.get(QuestionBank, bank_id)
        if bank is None:
            bank = QuestionBank(id=bank_id, course_id=course.id, category_name="Ngân hàng IT301 - Chương 4 Sắp xếp")
            db.add(bank)
            await db.flush()

        folder_id = oid("qfolder:IT301:ch4")
        folder = await db.get(QuestionFolder, folder_id)
        if folder is None:
            folder = QuestionFolder(id=folder_id, course_id=course.id, folder_name="Chương 4 - Thuật toán Sắp xếp", created_by=teacher.id)
            db.add(folder)
            await db.flush()

        q_specs = [
            ("Thuật toán sắp xếp nào đảm bảo O(n log n) ở cả trường hợp xấu nhất và có tính ổn định?", "LO2", "REMEMBER", "C",
             [("A", "Quick Sort", False), ("B", "Heap Sort", False), ("C", "Merge Sort", True), ("D", "Selection Sort", False)]),
            ("Cho mảng đã sắp xếp [1, 2, 3, 4, 5]. Nếu Quick Sort chọn pivot là phần tử đầu tiên, cây phân hoạch sẽ lệch như thế nào?", "LO2", "ANALYZE", "B",
             [("A", "Chia đôi đều mỗi bước O(n log n)", False), ("B", "Phân hoạch 0 và n-1 phần tử, suy biến O(n^2)", True), ("C", "Dừng ngay ở bước đầu O(1)", False), ("D", "Tốn O(n) bộ nhớ phụ", False)]),
            ("Khi trộn hai danh sách [(2,'a')] và [(2,'b')] trong Merge Sort, điều kiện nào bảo toàn thứ tự ổn định?", "LO3", "ANALYZE", "A",
             [("A", "left[i].key <= right[j].key", True), ("B", "left[i].key < right[j].key", False), ("C", "left[i].key >= right[j].key", False), ("D", "Đảo ngược mảng trước khi trộn", False)]),
            ("Ngưỡng dưới (lower bound) số phép so sánh của mọi thuật toán sắp xếp dựa trên so sánh là bao nhiêu?", "LO2", "REMEMBER", "C",
             [("A", "Ω(n)", False), ("B", "Ω(log n)", False), ("C", "Ω(n log n)", True), ("D", "Ω(n^2)", False)]),
            ("Bộ nhớ phụ (auxiliary space) của Merge Sort trên mảng kích thước n là bao nhiêu?", "LO1", "REMEMBER", "B",
             [("A", "O(1)", False), ("B", "O(n)", True), ("C", "O(log n)", False), ("D", "O(n^2)", False)]),
            ("Radix Sort có thể đạt thời gian tuyến tính O(d(n+k)) vì lý do nào?", "LO4", "UNDERSTAND", "D",
             [("A", "Dùng cây nhị phân", False), ("B", "Dùng đệ quy đuôi", False), ("C", "Chọn pivot ngẫu nhiên", False), ("D", "Không dựa trên so sánh trực tiếp giữa hai phần tử", True)]),
            ("Đoạn mã `if len(arr) <= 1: return arr` trong Merge Sort đóng vai trò gì?", "LO3", "UNDERSTAND", "A",
             [("A", "Điều kiện dừng (base case) của đệ quy", True), ("B", "Hàm trộn hai mảng", False), ("C", "Chọn phần tử chốt", False), ("D", "Giải phóng bộ nhớ", False)]),
            ("Heap Sort sử dụng cấu trúc dữ liệu nào để trích phần tử lớn nhất ở mỗi bước?", "LO1", "REMEMBER", "B",
             [("A", "Stack", False), ("B", "Binary Max-Heap", True), ("C", "Hash Table", False), ("D", "Queue", False)]),
            ("Khi cần sắp xếp 1 triệu số nguyên 32-bit trong RAM với thời gian thực thi nhanh nhất và ít cấp phát bộ nhớ động, thuật toán nào phù hợp?", "LO4", "EVALUATE", "C",
             [("A", "Bubble Sort", False), ("B", "Bogo Sort", False), ("C", "Introsort / Randomized Quick Sort hoặc Radix Sort", True), ("D", "Gnome Sort", False)]),
            ("Kiểm thử tính ổn định của thuật toán sắp xếp cần bộ test như thế nào?", "LO5", "APPLY", "A",
             [("A", "Các bản ghi có khóa trùng nhau nhưng giá trị định danh khác nhau", True), ("B", "Mảng rỗng", False), ("C", "Mảng chỉ có 1 phần tử", False), ("D", "Mảng các số thực ngẫu nhiên phân biệt", False)]),
        ]
        q_objs: list[Question] = []
        for idx, (qtxt, lo_code, bloom, corr, opts) in enumerate(q_specs, 1):
            qid = oid(f"q:IT301:ch4:{idx}")
            q = await db.get(Question, qid)
            if q is None:
                q = Question(
                    id=qid,
                    bank_id=bank.id,
                    folder_id=folder.id,
                    question_type=QuestionType.MULTIPLE_CHOICE.value,
                    difficulty="medium",
                    bloom_level=bloom,
                    question_text=qtxt,
                    options=[{"key": k, "text": t, "is_correct": is_c} for k, t, is_c in opts],
                    explanation=f"Đáp án đúng: {corr} (liên kết {lo_code}).",
                )
                db.add(q)
                await db.flush()
                await db.execute(
                    text("INSERT INTO examination.question_learning_objectives (question_id, lo_id) VALUES (:q, :l) ON CONFLICT DO NOTHING"),
                    {"q": q.id, "l": los[lo_code].id},
                )
            q_objs.append(q)

        quiz_id = oid("quiz:IT301:ch4")
        quiz = await db.get(Quiz, quiz_id)
        if quiz is None:
            quiz = Quiz(
                id=quiz_id,
                course_id=course.id,
                title="Kiểm tra Chương 4: Thuật toán Sắp xếp",
                time_limit_mins=15,
                created_by=teacher.id,
                available_from=anchor - timedelta(days=14),
                available_until=anchor + timedelta(days=14),
                status=QuizStatus.PUBLISHED.value,
                security_mode=SecurityMode.PRACTICE.value,
                grade_release_policy=GradeReleasePolicy.IMMEDIATE.value,
                max_attempts=2,
            )
            db.add(quiz)
            await db.flush()
            qq_objs: list[tuple[QuizQuestion, str]] = []
            for idx, (q, (qtxt, lo_code, bloom, corr, opts)) in enumerate(zip(q_objs, q_specs), 1):
                qq = QuizQuestion(
                    id=oid(f"qq:{quiz.id}:{q.id}"),
                    quiz_id=quiz.id,
                    question_id=q.id,
                    lo_id=los[lo_code].id,
                    question_order=idx,
                    question_type=q.question_type,
                    question_text_snapshot=q.question_text,
                    options_snapshot=q.options,
                    explanation_snapshot=q.explanation,
                    default_points=Decimal("1.00"),
                    bloom_level=q.bloom_level,
                )
                db.add(qq)
                qq_objs.append((qq, lo_code))
            await db.flush()

        # Quiz submissions for 5 students (scores: 9, 8, 8, 7, 4 -> feeds Heatmap + Midterm)
        quiz_correct_counts = [9, 8, 8, 7, 4]
        for stu, n_corr in zip(students, quiz_correct_counts):
            qsub_id = oid(f"qsub:{quiz.id}:{stu.id}")
            if await db.get(QuizSubmission, qsub_id) is None:
                ans_map = {}
                for i, q in enumerate(q_objs):
                    corr_key = next(o["key"] for o in q.options if o["is_correct"])
                    wrong_key = next(o["key"] for o in q.options if not o["is_correct"])
                    ans_map[str(oid(f'qaq:{qsub_id}:{q.id}'))] = corr_key if i < n_corr else wrong_key
                db.add(QuizSubmission(
                    id=qsub_id,
                    quiz_id=quiz.id,
                    user_id=stu.id,
                    attempt_number=1,
                    started_at=anchor - timedelta(days=10, minutes=12),
                    submitted_at=anchor - timedelta(days=10),
                    student_answers=ans_map,
                    auto_score=Decimal(str(n_corr)),
                    final_score=Decimal(str(n_corr)),
                    status=SubmissionStatus.FINALIZED.value,
                ))
                await db.flush()
                for i, (q, (qtxt, lo_code, bloom, corr, opts)) in enumerate(zip(q_objs, q_specs)):
                    corr_key = next(o["key"] for o in q.options if o["is_correct"])
                    wrong_key = next(o["key"] for o in q.options if not o["is_correct"])
                    chosen = corr_key if i < n_corr else wrong_key
                    db.add(QuizAttemptQuestion(
                        id=oid(f"qaq:{qsub_id}:{q.id}"),
                        submission_id=qsub_id,
                        quiz_question_id=oid(f"qq:{quiz.id}:{q.id}"),
                        question_id=q.id,
                        lo_id=los[lo_code].id,
                        question_order=i + 1,
                        question_type=q.question_type,
                        question_text=q.question_text,
                        options_snapshot=q.options,
                        explanation_snapshot=q.explanation,
                        default_points=Decimal("1.00"),
                        bloom_level=q.bloom_level,
                    ))
        await db.flush()

        # 10. Attendance Session & Records (in attendance.* schema!)
        att_sess_id = oid("att_sess:IT301:1")
        att_exists = (await db.execute(text("SELECT id FROM attendance.sessions WHERE id = :id"), {"id": att_sess_id})).scalar_one_or_none()
        if att_exists is None:
            await db.execute(
                text("""
                    INSERT INTO attendance.sessions (id, course_id, title, session_date, scheduled_at, status, duration_seconds, rotation_seconds, opened_by, opened_at, closed_at, starts_at, valid_until)
                    VALUES (:id, :cid, 'Buổi 4: Thực hành Thuật toán Sắp xếp', :sdate, :sched, 'CLOSED', 300, 30, :opened_by, :sched, :closed, :sched, :closed)
                """),
                {
                    "id": att_sess_id,
                    "cid": course.id,
                    "sdate": (anchor - timedelta(days=12)).date(),
                    "sched": anchor - timedelta(days=12),
                    "closed": anchor - timedelta(days=12) + timedelta(minutes=15),
                    "opened_by": teacher.id,
                },
            )
            att_statuses = ["PRESENT", "PRESENT", "PRESENT", "LATE", "ABSENT_UNEXCUSED"]
            for stu, st in zip(students, att_statuses):
                await db.execute(
                    text("""
                        INSERT INTO attendance.records (id, session_id, student_id, course_id, status, check_in_method, checked_in_at, updated_by)
                        VALUES (:id, :sid, :uid, :cid, :st, 'MANUAL', :cat, :actor)
                        ON CONFLICT (session_id, student_id) DO NOTHING
                    """),
                    {
                        "id": oid(f"att_rec:{att_sess_id}:{stu.id}"),
                        "sid": att_sess_id,
                        "uid": stu.id,
                        "cid": course.id,
                        "st": st,
                        "cat": anchor - timedelta(days=12),
                        "actor": teacher.id,
                    },
                )

        # 11. Assignment BT2 + 4-level Rubric (4.0 / 3.0 / 3.0)
        asg_id = oid("asg:IT301:bt2")
        asg = await db.get(Assignment, asg_id)
        if asg is None:
            asg = Assignment(
                id=asg_id,
                course_id=course.id,
                title="BT2: Cài đặt và Benchmark Merge Sort & Quick Sort",
                instructions="Cài đặt hoàn chỉnh Merge Sort và Randomized Quick Sort bằng Python, viết unit test edge cases và tính ổn định, đo benchmark 100.000 phần tử. Khai báo AI Disclosure (YELLOW) và tham gia Viva.",
                submission_type="HYBRID",
                allowed_extensions=".zip,.pdf,.docx,.py",
                max_file_size_mb=25,
                is_group_assignment=False,
                assignment_type="standard",
                is_graded=True,
                grade_category="ASSIGNMENT",
                available_from=anchor - timedelta(days=14),
                due_date=anchor - timedelta(hours=12),
                until_date=anchor + timedelta(days=14),
                late_penalty_percent=Decimal("5.00"),
                is_viva_required=True,
                viva_question_count=3,
                viva_difficulty="MEDIUM",
                ai_policy_level="YELLOW",
                is_published=True,
                max_points=Decimal("10.0"),
                repo_rules={
                    "enabled": True,
                    "repo_name_pattern": "^OLP2026-.*$",
                    "required_structure": ["README.md", "src/"],
                    "file_naming_convention": "snake_case",
                },
                created_by=teacher.id,
                created_at=anchor - timedelta(days=14),
            )
            db.add(asg)
            await db.flush()
            for lo_c in ("LO2", "LO3", "LO5", "LO6"):
                await db.execute(
                    text("""
                        INSERT INTO assessment.assignment_learning_objectives (id, assignment_id, lo_id, allocation_percent, source, is_confirmed)
                        VALUES (:id, :aid, :lid, 25.00, 'INSTRUCTOR', TRUE)
                        ON CONFLICT DO NOTHING
                    """),
                    {"id": oid(f"asg_lo:{asg.id}:{lo_c}"), "aid": asg.id, "lid": los[lo_c].id},
                )

        rub_id = oid("rubric:IT301:bt2")
        rub = await db.get(Rubric, rub_id)
        if rub is None:
            rub = Rubric(id=rub_id, assignment_id=asg.id, title="Rubric BT2: Merge Sort & Quick Sort", total_points=Decimal("10.0"), is_frozen=False, version=1)
            db.add(rub)
            await db.flush()
            crit_defs = [
                (1, "Cài đặt đúng thuật toán Merge Sort & Quick Sort", "LO3", Decimal("4.0"), [
                    ("EXCELLENT", "Xuất sắc", "Cài đặt chuẩn xác, xử lý đủ edge case và tính ổn định.", 4.0),
                    ("GOOD", "Tốt", "Chạy đúng các test cơ bản, thiếu 1-2 edge case.", 3.0),
                    ("PROFICIENT", "Đạt", "Cài đặt được ý tưởng chính nhưng còn lỗi nhỏ.", 2.0),
                    ("INSUFFICIENT", "Chưa đạt", "Không chạy được hoặc sai thuật toán.", 0.5),
                ]),
                (2, "Phân tích độ phức tạp & Benchmark thực nghiệm", "LO2", Decimal("3.0"), [
                    ("EXCELLENT", "Xuất sắc", "Đo đạc 100k phần tử rõ ràng, phân tích sâu O(n log n) vs O(n^2).", 3.0),
                    ("GOOD", "Tốt", "Có benchmark và giải thích đúng Big-O.", 2.2),
                    ("PROFICIENT", "Đạt", "Chỉ nêu được lý thuyết Big-O cơ bản.", 1.5),
                    ("INSUFFICIENT", "Chưa đạt", "Thiếu phân tích và thiếu số liệu đo.", 0.5),
                ]),
                (3, "Bảo vệ Viva & Giải thích mã nguồn", "LO6", Decimal("3.0"), [
                    ("EXCELLENT", "Xuất sắc", "Trả lời mạch lạc, hiểu rõ base case, partition và vai trò AI.", 3.0),
                    ("GOOD", "Tốt", "Giải thích đúng phần chính, còn lúng túng ở 1 câu phụ.", 2.2),
                    ("PROFICIENT", "Đạt", "Hiểu ý chính nhưng giải thích chưa sâu.", 1.5),
                    ("INSUFFICIENT", "Chưa đạt", "Không giải thích được mã nguồn trong bài nộp.", 0.5),
                ]),
            ]
            for c_idx, c_title, lo_c, max_p, levels in crit_defs:
                db.add(RubricCriteria(
                    id=oid(f"rcrit:{rub.id}:{c_idx}"),
                    rubric_id=rub.id,
                    lo_id=los[lo_c].id,
                    title=c_title,
                    max_points=max_p,
                    rating_levels=[{"level": lv, "label": lb, "description": d, "points": pts} for lv, lb, d, pts in levels],
                    order_index=c_idx,
                ))
            await db.flush()

        # 12. Integrity Pledge -> Submission -> Artifact -> Summary -> Viva (for 5 students)
        # SV001: GRADED, SV006: VIVA_COMPLETED, SV011: VIVA_COMPLETED, SV015: PENDING_VIVA, SV020: PENDING_VIVA
        sub_specs = [
            (students[0], "GRADED", 100, [], "Em tự cài đặt toàn bộ thuật toán và viết unit test không dùng AI."),
            (students[1], "VIVA_COMPLETED", 75, ["ChatGPT", "GitHub Copilot"], "Dùng AI gợi ý bộ sinh test ngẫu nhiên; toàn bộ hàm merge_sort() và partition() tự cài đặt."),
            (students[2], "VIVA_COMPLETED", 85, ["ChatGPT"], "Dùng AI giải thích cách đo thời gian bằng timeit."),
            (students[3], "PENDING_VIVA", 80, ["ChatGPT"], "Tham khảo AI giải thích base case đệ quy."),
            (students[4], "PENDING_VIVA", 90, [], "Không sử dụng AI."),
        ]
        prev_hash = None
        sub_objs: list[AssignmentSubmission] = []
        for idx, (stu, st_status, pct, tools, desc) in enumerate(sub_specs):
            pledge_id = oid(f"pledge:{asg.id}:{stu.id}")
            cur_hash = hashlib.sha256(f"{pledge_id}:{asg.id}:{stu.id}:{pct}".encode()).hexdigest()
            if await db.get(IntegrityPledge, pledge_id) is None:
                db.add(IntegrityPledge(
                    id=pledge_id,
                    assignment_id=asg.id,
                    user_id=stu.id,
                    pledge_version="v1.0",
                    ai_policy_level="YELLOW",
                    self_contribution_pct=pct,
                    ai_disclosure_snapshot={"self_contribution_pct": pct, "tools_used": tools, "usage_description": desc},
                    signed_at=anchor - timedelta(days=5 - idx, minutes=5),
                    previous_hash=prev_hash,
                    current_hash=cur_hash,
                ))
                await db.flush()
            prev_hash = cur_hash

            sub_id = oid(f"sub:{asg.id}:{stu.id}:v1")
            sub = await db.get(AssignmentSubmission, sub_id)
            if sub is None:
                s_key, s_bytes, s_sha = copy_to_upload_submissions(synthetic / "it301-sorting-sv06.zip", sub_id)
                sub = AssignmentSubmission(
                    id=sub_id,
                    assignment_id=asg.id,
                    user_id=stu.id,
                    version=1,
                    rubric_version=1,
                    project_title=f"Cài đặt & Benchmark Merge Sort, Quick Sort ({stu.user_code})",
                    file_url=s_key,
                    comments="Bài nộp hoàn thiện kèm unit tests kiểm tra edge cases và tính ổn định.",
                    ai_disclosure_data={"self_contribution_pct": pct, "tools_used": tools, "usage_description": desc},
                    self_contribution_pct=pct,
                    is_pledge_signed=True,
                    submitted_at=anchor - timedelta(days=5 - idx),
                    is_late=False,
                    late_penalty_applied=Decimal("0.00"),
                    status=st_status,
                )
                db.add(sub)
                await db.flush()
                db.add(SubmissionArtifact(
                    id=oid(f"art:{sub.id}"),
                    submission_id=sub.id,
                    artifact_type="FILE",
                    storage_key=s_key,
                    original_name="it301-sorting-sv06.zip",
                    media_type="application/zip",
                    byte_size=s_bytes,
                    sha256_checksum=s_sha,
                    scan_status="CLEAN",
                    created_at=anchor - timedelta(days=5 - idx),
                ))
                db.add(SubmissionSummary(
                    id=oid(f"sum:{sub.id}"),
                    submission_id=sub.id,
                    submission_version=1,
                    input_digest_sha256=s_sha,
                    summary_text="Mã nguồn Python gồm merge_sort.py (dùng <= giữ tính ổn định), quick_sort.py (randomized pivot) và test_sorting.py kiểm tra mảng rỗng, trùng lặp và stability.",
                    digest_type="CODE",
                    summary_metadata={"source": "p0_seed_summary", "files": ["merge_sort.py", "quick_sort.py", "test_sorting.py"]},
                    provider_model="offline_excerpt",
                    prompt_version="v1",
                    status="COMPLETED",
                ))
                await db.flush()

                # Viva transcript (only for GRADED and VIVA_COMPLETED; PENDING_VIVA stays READY)
                v_status = "COMPLETED" if st_status in ("GRADED", "VIVA_COMPLETED") else "READY"
                questions = [
                    {"id": "q1", "question_index": 1, "total_questions": 3, "question_text": "Giải thích điều kiện dừng (base case) và chi phí bộ nhớ phụ O(n) của Merge Sort trong bài nộp của bạn.", "category": "DEFENSE"},
                    {"id": "q2", "question_index": 2, "total_questions": 3, "question_text": "Trong hàm partition() của Quick Sort, chọn pivot ở phần tử đầu tiên gây ra rủi ro gì khi mảng đã sắp xếp?", "category": "DEFENSE"},
                    {"id": "q3", "question_index": 3, "total_questions": 3, "question_text": "Bạn kiểm chứng tính ổn định (stability) của Merge Sort bằng bộ test nào?", "category": "DEFENSE"},
                ]
                if v_status == "COMPLETED":
                    ans_text_3 = (
                        "Em dùng danh sách tuple (key, tag) như [(2,'a'), (2,'b')] để kiểm tra phần tử 'a' luôn đứng trước 'b'."
                        if idx in (0, 1)
                        else "Em chỉ chạy thử mảng số nguyên bình thường, chưa rõ phần này."
                    )
                    answers = {
                        "q1": {"answer_text": "Base case là len(arr) <= 1; mảng phụ dùng để gộp 2 nửa đã sắp xếp nên tốn O(n) RAM.", "time_spent_seconds": 32, "submitted_at": (anchor - timedelta(days=4 - idx)).isoformat()},
                        "q2": {"answer_text": "Nếu mảng đã sắp xếp và chọn pivot đầu, phân hoạch lệch 0 và n-1 khiến độ phức tạp lên O(n^2).", "time_spent_seconds": 38, "submitted_at": (anchor - timedelta(days=4 - idx)).isoformat()},
                        "q3": {"answer_text": ans_text_3, "time_spent_seconds": 29, "submitted_at": (anchor - timedelta(days=4 - idx)).isoformat()},
                    }
                    v_payload = {"total_questions": 3, "current_index": 3, "questions": questions, "answers": answers}
                    ev_sha = hashlib.sha256(json.dumps(v_payload, sort_keys=True).encode()).hexdigest()
                    db.add(VivaTranscript(
                        id=oid(f"viva:{sub.id}"),
                        submission_id=sub.id,
                        questions_answers=v_payload,
                        violation_logs=[],
                        started_at=anchor - timedelta(days=4 - idx, minutes=5),
                        completed_at=anchor - timedelta(days=4 - idx),
                        status="COMPLETED",
                        current_question_index=3,
                        duration_seconds=300,
                        sealed_at=anchor - timedelta(days=4 - idx),
                        evidence_checksum=ev_sha,
                    ))
                else:
                    v_payload = {"total_questions": 3, "current_index": 0, "questions": questions, "answers": {}}
                    db.add(VivaTranscript(
                        id=oid(f"viva:{sub.id}"),
                        submission_id=sub.id,
                        questions_answers=v_payload,
                        violation_logs=[],
                        started_at=anchor - timedelta(days=4 - idx),
                        status="READY",
                        current_question_index=0,
                    ))
            sub_objs.append(sub)

        await seed_sorting_revision(
            db, sub_objs[1], synthetic / "it301-sorting-sv06.zip",
            synthetic / "it301-sorting-sv06-v2.zip", anchor - timedelta(days=2, hours=12),
        )
        await db.flush()

        # 13. Gradebook Structure (4 categories 20/10/25/45 -> groups -> columns -> sync attendance -> grade SV001 -> recalculate)
        weights = {"assignments": Decimal("20.00"), "attendance": Decimal("10.00"), "midterm": Decimal("25.00"), "final": Decimal("45.00")}
        cats = (await db.execute(select(CourseGradebookCategory).where(CourseGradebookCategory.course_id == course.id))).scalars().all()
        for c in cats:
            c.weight_percent = weights[c.category_key]
            c.is_active = True

        groups_map: dict[str, GradebookGroup] = {}
        for ck, gname in [("assignments", "Bài tập thực hành"), ("attendance", "Chuyên cần"), ("midterm", "Kiểm tra giữa kỳ"), ("final", "Đồ án / Thi cuối kỳ")]:
            gid = oid(f"gb_grp:{course.id}:{ck}")
            grp = await db.get(GradebookGroup, gid)
            if grp is None:
                grp = GradebookGroup(
                    id=gid,
                    course_id=course.id,
                    category_key=ck,
                    group_name=gname,
                    weight_percent=Decimal("100.00"),
                    distribution_mode="EQUAL",
                    is_active=True,
                )
                db.add(grp)
                await db.flush()
            groups_map[ck] = grp

        col_specs = [
            ("assignments", "ASSIGNMENT", asg.id, "BT2: Merge Sort & Quick Sort", Decimal("10.00")),
            ("midterm", "EXAMINATION", quiz.id, "Quiz Chương 4: Sắp xếp", Decimal("10.00")),
            ("final", "MANUAL", None, "Đồ án cuối kỳ (Dự kiến)", Decimal("10.00")),
        ]
        cols_map: dict[str, GradebookColumn] = {}
        for ck, itype, iid, ctitle, max_p in col_specs:
            cid = oid(f"gb_col:{course.id}:{ck}")
            col = await db.get(GradebookColumn, cid)
            if col is None:
                col = GradebookColumn(
                    id=cid,
                    course_id=course.id,
                    group_id=groups_map[ck].id,
                    item_type=itype,
                    item_id=iid,
                    title=ctitle,
                    max_points=max_p,
                    is_active=True,
                )
                db.add(col)
                await db.flush()
            cols_map[ck] = col

        # Sync attendance grade column & scores via official service
        await sync_attendance_grade(db, course.id, teacher)

        # Record Midterm Quiz scores into midterm column
        for stu, n_corr in zip(students, quiz_correct_counts):
            gid = oid(f"grade:{cols_map['midterm'].id}:{stu.id}")
            if await db.get(Grade, gid) is None:
                db.add(Grade(
                    id=gid,
                    column_id=cols_map["midterm"].id,
                    user_id=stu.id,
                    official_score=Decimal(str(n_corr)),
                    source_type="SYSTEM",
                    graded_by=teacher.id,
                    graded_at=anchor - timedelta(days=9),
                ))

        # Grade SV001 (Persona A) on BT2 (9.5/10) with audit log
        sv01_grade_id = oid(f"grade:{cols_map['assignments'].id}:{students[0].id}")
        if await db.get(Grade, sv01_grade_id) is None:
            sv01_grade = Grade(
                id=sv01_grade_id,
                column_id=cols_map["assignments"].id,
                user_id=students[0].id,
                official_score=Decimal("9.50"),
                rubric_scores={"criterion_1": 4.0, "criterion_2": 2.5, "criterion_3": 3.0},
                instructor_feedback="Cài đặt chuẩn xác, kiểm thử stability đầy đủ, trả lời Viva xuất sắc.",
                source_type="MANUAL",
                submission_id=sub_objs[0].id,
                source_ref=sub_objs[0].id,
                graded_by=teacher.id,
                graded_at=anchor - timedelta(days=2),
            )
            db.add(sv01_grade)
            await db.flush()
            db.add(GradeAuditLog(
                id=oid(f"gaudit:{sv01_grade.id}"),
                grade_id=sv01_grade.id,
                course_id=course.id,
                student_id=students[0].id,
                column_id=cols_map["assignments"].id,
                actor_id=teacher.id,
                action_type="SPEEDGRADER_GRADE",
                entity_name="grade",
                entity_id=sv01_grade.id,
                old_values=None,
                new_values={"official_score": "9.50", "submission_version": 1},
                new_score=Decimal("9.50"),
                extra_metadata={"submission_id": str(sub_objs[0].id), "submission_version": 1},
                reason="Chấm điểm SpeedGrader bài nộp BT2 (SV001)",
            ))

        await db.commit()

    # 14. Post-commit official pipelines: RAG Text Index + Gradebook Recalculate + Heatmap
    await run_tutor_index("backfill", course.id, embed=False)

    async with AsyncSessionLocal() as db:
        t_obj = await db.get(User, teacher.id)
        recalc_res = await GradebookService(db).recalculate(course.id, t_obj)
        diag_res = await DiagnosticAggregationService(db).compute_and_persist(course.id, persist=True)
        await db.commit()

    return {
        "status": "SEEDED_P0_OK",
        "course_id": str(course.id),
        "course_code": course.course_code,
        "lecturer": teacher.email,
        "students": [s.email for s in students],
        "recalculated_students": recalc_res.student_count if hasattr(recalc_res, "student_count") else len(students),
        "heatmap_cells": len(diag_res.get("cells", [])),
    }



def p1id(key: str) -> uuid.UUID:
    return uuid.uuid5(OLP_NS, f"adlas-olp-p1:{key}")


STUDENT_SPECS = [
    (1, "olp.sv01@example.com", "Nguyễn Minh Khôi", "A", 9.3),
    (2, "olp.sv02@example.com", "Trần Thảo Vy", "A", 9.1),
    (3, "olp.sv03@example.com", "Lê Quốc Bảo", "A", 8.9),
    (4, "olp.sv04@example.com", "Phạm Ngọc Hân", "A", 9.4),
    (5, "olp.sv05@example.com", "Hoàng Gia Huy", "A", 8.8),
    (6, "olp.sv06@example.com", "Vũ Đức Anh", "B", 8.5),
    (7, "olp.sv07@example.com", "Đặng Khánh Linh", "B", 8.3),
    (8, "olp.sv08@example.com", "Bùi Tuấn Kiệt", "B", 8.1),
    (9, "olp.sv09@example.com", "Đỗ Hải Yến", "B", 8.4),
    (10, "olp.sv10@example.com", "Ngô Quang Vinh", "B", 8.0),
    (11, "olp.sv11@example.com", "Lý Gia Bảo", "C", 6.2),
    (12, "olp.sv12@example.com", "Trịnh Minh Thư", "C", 6.0),
    (13, "olp.sv13@example.com", "Phan Thành Đạt", "C", 5.8),
    (14, "olp.sv14@example.com", "Mai Phương Anh", "C", 6.1),
    (15, "olp.sv15@example.com", "Đinh Hoàng Nam", "D", 7.8),
    (16, "olp.sv16@example.com", "Tạ Ngọc Diệp", "D", 7.5),
    (17, "olp.sv17@example.com", "Lương Văn Hùng", "D", 7.6),
    (18, "olp.sv18@example.com", "Chu Bảo Ngọc", "D", 8.0),
    (19, "olp.sv19@example.com", "Vương Thế Sơn", "D", 7.4),
    (20, "olp.sv20@example.com", "Kiều Anh Tuấn", "E", 4.8),
    (21, "olp.sv21@example.com", "Tống Minh Châu", "E", 4.5),
    (22, "olp.sv22@example.com", "Dương Hồng Phúc", "E", 5.0),
    (23, "olp.sv23@example.com", "Hà Thanh Trúc", "E", 4.6),
    (24, "olp.sv24@example.com", "Cao Nhật Minh", "E", 5.2),
    (25, "olp.sv25@example.com", "Quách Gia Linh", "F", 2.5),
    (26, "olp.sv26@example.com", "Lâm Quốc Trung", "F", 2.8),
    (27, "olp.sv27@example.com", "Nghiêm Bảo Trâm", "F", 2.0),
    (28, "olp.sv28@example.com", "Thái Minh Quân", "G", 8.7),
    (29, "olp.sv29@example.com", "Từ Khánh Vy", "G", 8.5),
    (30, "olp.sv30@example.com", "Châu Hoàng Long", "G", 8.6),
]

IT301_EXTRA_MODULES = [
    (1, "Chương 1: Nhập môn Cấu trúc dữ liệu & Độ phức tạp"),
    (2, "Chương 2: Danh sách mảng & Danh sách liên kết"),
    (3, "Chương 3: Ngăn xếp, Hàng đợi & Hàng đợi ưu tiên"),
    (5, "Chương 5: Bảng băm (Hash Tables)"),
    (6, "Chương 6: Cây nhị phân & Cây tìm kiếm nhị phân (BST)"),
    (7, "Chương 7: Đồ thị & Duyệt đồ thị (BFS/DFS)"),
    (8, "Chương 8: Đồ án cuối kỳ & Bảo vệ Viva"),
]

IT301_EXTRA_MATERIALS = [
    (1, "ods-ch01-intro.pdf", "PDF", "Giáo trình Ch.1: Nhập môn CTDL & Big-O (ODS)", "LO1", 40),
    (2, "ods-ch02-03-lists.pdf", "PDF", "Giáo trình Ch.2-3: Danh sách mảng & Liên kết (ODS)", "LO1", 45),
    (3, "ods-ch10-heaps-stacks.pdf", "PDF", "Giáo trình Ch.10: Binary Heaps & Priority Queue (ODS)", "LO3", 35),
    (5, "ods-ch05-hashing.pdf", "PDF", "Giáo trình Ch.5: Bảng băm & Hashing (ODS)", "LO1", 40),
    (5, "ch5-hashing-slides.pptx", "SLIDE", "Slide Ch.5: Bảng băm & Xử lý xung đột", "LO4", 20),
    (6, "ods-ch06-bst.pdf", "PDF", "Giáo trình Ch.6: Cây nhị phân & BST (ODS)", "LO1", 40),
    (6, "ch6-bst-notes.md", "DOCUMENT", "Ghi chú Ch.6: Duyệt cây & Phép toán BST", "LO3", 15),
    (7, "ods-ch12-graphs.pdf", "PDF", "Giáo trình Ch.12: Đồ thị & BFS/DFS (ODS)", "LO3", 45),
    (8, "ch8-final-project-guide.docx", "DOCUMENT", "Hướng dẫn Đồ án cuối kỳ & Bảo vệ Viva IT301", "LO5", 20),
]

IT201_MODULES = [
    (1, "Chương 1: Khởi đầu với Python & Jupyter"),
    (2, "Chương 2: Kiểu dữ liệu & Chuyển đổi kiểu"),
    (3, "Chương 3: Hàm tích hợp & Thư viện"),
    (4, "Chương 4: Cấu trúc Lists & Vòng lặp for"),
    (5, "Chương 5: Câu lệnh điều kiện if/else"),
    (6, "Chương 6: Viết hàm & Phạm vi biến"),
    (7, "Chương 7: Xử lý dữ liệu bảng với Pandas"),
    (8, "Chương 8: Gỡ lỗi, Phong cách lập trình & Bài tập tổng hợp"),
]

IT201_MATERIALS = [
    (1, "py-ch1-intro.pptx", "SLIDE", "Slide Ch.1: Khởi đầu với Python & Jupyter", "LO1", 20),
    (2, "py-ch2-types.md", "DOCUMENT", "Ghi chú Ch.2: Kiểu dữ liệu & Ép kiểu", "LO1", 15),
    (3, "py-ch3-libraries.md", "DOCUMENT", "Ghi chú Ch.3: Hàm tích hợp & Thư viện", "LO2", 15),
    (4, "py-ch4-lists-loops.pptx", "SLIDE", "Slide Ch.4: Lists & Vòng lặp for", "LO2", 20),
    (5, "py-ch5-conditionals.md", "DOCUMENT", "Ghi chú Ch.5: Điều kiện if/elif/else", "LO2", 15),
    (6, "py-ch6-functions.docx", "DOCUMENT", "Thực hành Ch.6: Viết hàm & Scope", "LO3", 25),
    (7, "py-ch7-tabular.md", "DOCUMENT", "Ghi chú Ch.7: Pandas & Synthetic CSV", "LO4", 20),
    (7, "py-ch7-slides.pptx", "SLIDE", "Slide Ch.7: Trực quan hóa & Lọc DataFrame", "LO4", 20),
    (8, "py-ch8-style-handbook.pdf", "PDF", "Sổ tay Ch.8: PEP 8 & Debugging Handbook", "LO5", 25),
    (8, "py-ch8-lab.docx", "DOCUMENT", "Bài tập tổng hợp Ch.8: Data Cleaner & Pytest", "LO5", 30),
]

IT401_MODULES = [
    (1, "Chương 1: Tổng quan Quản lý phiên bản"),
    (2, "Chương 2: Cấu hình & Khởi tạo Git Repository"),
    (3, "Chương 3: Theo dõi thay đổi & Lịch sử Commit"),
    (4, "Chương 4: Bỏ qua file (.gitignore) & Remote Repositories"),
    (5, "Chương 5: Cộng tác nhóm trên GitHub"),
    (6, "Chương 6: Xử lý Xung đột Merge Conflicts"),
    (7, "Chương 7: Khoa học mở & Giấy phép phần mềm nguồn mở"),
    (8, "Chương 8: Đồ án nhóm, Repomix & Bảo vệ Viva"),
]

IT401_MATERIALS = [
    (1, "git-ch1-basics.pptx", "SLIDE", "Slide Ch.1: Tổng quan Quản lý phiên bản", "LO1", 20),
    (2, "git-ch2-create.md", "DOCUMENT", "Ghi chú Ch.2: Cấu hình & Khởi tạo Git Repo", "LO1", 15),
    (3, "git-ch3-changes.md", "DOCUMENT", "Ghi chú Ch.3: Theo dõi thay đổi & Commit", "LO2", 15),
    (4, "git-ch4-remotes.docx", "DOCUMENT", "Thực hành Ch.4: .gitignore & Remote Repo", "LO2", 20),
    (5, "git-ch5-collab.pptx", "SLIDE", "Slide Ch.5: Cộng tác nhóm & Pull Request", "LO3", 20),
    (5, "git-ch5-workflow.md", "DOCUMENT", "Quy ước Commit & Checklist Review PR", "LO3", 15),
    (6, "git-ch6-conflict-lab.docx", "DOCUMENT", "Lab Ch.6: Xử lý Merge Conflicts", "LO4", 25),
    (7, "git-ch7-licensing.md", "DOCUMENT", "Ghi chú Ch.7: Giấy phép Nguồn mở & CC-BY", "LO4", 15),
    (7, "git-ch7-open-science.pdf", "PDF", "Tài liệu Ch.7: Open Science & Reproducibility", "LO4", 25),
    (8, "git-ch8-team-viva-guide.docx", "DOCUMENT", "Hướng dẫn Ch.8: Đồ án nhóm & Viva Thành viên", "LO5", 25),
]


# Each question has a source-aligned prompt, keyed answer and two plausible misconceptions.
QUIZ_ITEMS = {
    "it301-final": (
        ("LO1", "Với h(k) = k mod 7, chèn 10 rồi 17 bằng dò tuyến tính vào bảng rỗng. Khóa 17 nằm ở đâu?", "Ô 4 sau khi dò qua ô 3.", "Ô 3 cùng với khóa 10.", "Ô 0 vì khóa 17 vượt kích thước bảng.", "Hai khóa cùng băm về ô 3; ô liền sau còn trống."),
        ("LO4", "Khi xóa khóa giữa một cụm dò tuyến tính, trạng thái nào giữ đường tìm các khóa sau nó?", "Đánh dấu ô đã xóa.", "Đánh dấu ô chưa từng dùng.", "Đánh dấu các ô sau nó là đã xóa.", "Tìm kiếm được tiếp tục qua ô đã xóa và chỉ dừng ở ô chưa từng dùng."),
        ("LO3", "Chèn 8, 4, 10, 6 vào BST rỗng, rồi tìm 6. Thứ tự nút được thăm là gì?", "8 → 4 → 6.", "8 → 10 → 6.", "4 → 6 → 8.", "Từ 8 đi trái, từ 4 đi phải vì 6 nằm giữa chúng."),
        ("LO2", "Chèn các khóa tăng dần vào BST không cân bằng. Chi phí tìm khóa lớn nhất trong trường hợp này là gì?", "Tuyến tính theo số nút.", "Logarit theo số nút.", "Hằng số vì khóa lớn nhất nằm ở nút gốc.", "Mỗi khóa mới trở thành con phải, làm cây suy biến thành một đường."),
        ("LO4", "Cần ít cạnh nhất từ A tới B trên đồ thị không trọng số. Thuật toán nào phù hợp?", "BFS từ A và lưu đỉnh cha khi thăm lần đầu.", "DFS và dừng ngay khi gặp B.", "Duyệt cạnh theo tên đỉnh rồi lấy đường đầu tiên.", "BFS thăm theo lớp khoảng cách, nên lần đầu gặp B đã đạt số cạnh tối thiểu."),
        ("LO3", "Đồ thị vô hướng có các cạnh A–B, B–C, C–A. Điều gì ngăn BFS đưa A vào hàng đợi lần nữa?", "Đánh dấu đã thăm ngay khi đưa đỉnh vào hàng đợi.", "Đặt hàng đợi rỗng mỗi khi gặp một cạnh ngược.", "Tăng trọng số cạnh quay về A.", "Tập đã thăm chặn việc đưa lại một đỉnh qua các cạnh của chu trình."),
    ),
    "it201-midterm": (
        ("LO1", 'Dòng CSV có điểm là chuỗi "7". Biểu thức nào cộng thêm một điểm và cho kết quả số nguyên 8?', 'int("7") + 1', '"7" + "1"', 'str(7) + str(1)', "Ép sang số nguyên trước khi cộng; phép cộng hai chuỗi chỉ nối văn bản."),
        ("LO2", "Vòng lặp giữ score >= 5 trong [4, 5, 9] tạo danh sách nào?", "[5, 9]", "[9]", "[4, 5, 9]", "Điểm bằng ngưỡng thỏa điều kiện >=; điểm 4 thì không."),
        ("LO2", "Hai điều kiện x >= 5 và x >= 8 được đặt lần lượt trong if/elif. Với x = 9, nhánh nào chạy?", "Chỉ nhánh x >= 5.", "Cả hai nhánh chạy.", "Chỉ nhánh x >= 8.", "Python chạy nhánh đúng đầu tiên trong một chuỗi if/elif."),
        ("LO3", "Một hàm chỉ print(tong) và không có return. Gán ket_qua = ham() thì ket_qua nhận gì?", "None.", "Giá trị của tong.", "Chuỗi ký tự đã in ra.", "In ra màn hình không trả giá trị về chỗ gọi."),
        ("LO3", "Hàm gán x = 2 trong thân và không khai báo global. Biến x bên ngoài đang là 5. Sau khi gọi hàm, x bên ngoài là bao nhiêu?", "5.", "2.", "None.", "Phép gán trong hàm tạo tên cục bộ và không thay tên ở ngoài."),
        ("LO2", "Một hàm tính trung bình danh sách điểm. Điều cần làm trước phép chia là gì?", "Xử lý trường hợp danh sách rỗng theo hợp đồng của hàm.", "Thêm 0 vào mọi danh sách trước khi tính.", "Đổi tổng thành chuỗi để tránh chia cho 0.", "Danh sách rỗng có độ dài 0, nên cần quy định phản hồi trước khi chia."),
    ),
    "it401-midterm": (
        ("LO2", "Muốn đưa riêng test_cli.py vào commit kế tiếp, còn README.md đã sửa nhưng chưa muốn commit. Dùng lệnh nào?", "git add test_cli.py rồi kiểm tra git diff --cached.", "git add . rồi commit.", "git commit -am với cả hai tệp đã được theo dõi.", "Chỉ stage tệp kiểm thử và xem lại nội dung đang được stage."),
        ("LO3", "Đang ở nhánh main đã đồng bộ. Lệnh nào tạo và chuyển sang nhánh sửa bộ lọc?", "git switch -c fix/empty-filter", "git branch fix/empty-filter", "git switch main", "Tùy chọn -c tạo nhánh và chuyển HEAD sang nhánh đó."),
        ("LO3", "PR sửa hành vi đầu vào rỗng. Reviewer cần bằng chứng nào trước khi chấp thuận?", "Diff tập trung, test đầu vào rỗng và các ca cũ cùng chạy đạt.", "Một commit mới là đủ dù CI lỗi.", "Ảnh terminal không nêu lệnh hoặc đầu vào.", "Test hồi quy chứng minh lỗi đã được sửa và test cũ chứng minh phạm vi ảnh hưởng."),
        ("LO4", "Git báo xung đột vì hai nhánh cùng sửa một hàm. Cần làm gì sau khi đọc cả hai thay đổi?", "Hợp nhất hành vi mong muốn, bỏ dấu xung đột, chạy test rồi stage tệp.", "Xóa cả tệp và merge để hết dấu xung đột.", "Luôn chọn bản mới hơn, không cần hiểu thay đổi.", "Giải quyết xung đột theo hành vi nghiệp vụ, rồi xác minh trước khi ghi nhận."),
        ("LO2", "Sau khi đã commit .env, thêm nó vào .gitignore có tác dụng gì với tệp đang được theo dõi?", "Không tự bỏ theo dõi tệp đã commit.", "Tự xóa tệp khỏi mọi commit cũ.", "Tự biến tệp thành untracked ngay.", "Gitignore chỉ ảnh hưởng cách Git xét các tệp chưa được theo dõi."),
        ("LO3", "Nhánh tính năng cần cập nhật trước review vì main đã thay đổi. Sau khi tích hợp main, cần làm gì?", "Chạy lại test liên quan và kiểm tra diff PR để xác nhận phạm vi.", "Bỏ qua test vì main từng có CI xanh.", "Xóa PR rồi mở lại để tự sửa khác biệt.", "Sự kết hợp thay đổi có thể gây lỗi dù hai nhánh từng đạt test riêng."),
    ),
}


ASSIGNMENT_INSTRUCTIONS = {
    "it301-bt1": "Cài ArrayStack và danh sách liên kết đơn có thao tác thêm, lấy và xóa. Nộp mã nguồn, bộ test cho cấu trúc rỗng và chuỗi thao tác hỗn hợp, cùng bảng so sánh chi phí của từng thao tác.",
    "it301-bt3": "Cài bảng băm và cây tìm kiếm nhị phân trên cùng tập khóa. Thử dữ liệu có va chạm và dãy khóa tăng dần. Nộp mã, kết quả truy vết tìm/xóa và nhận xét về trường hợp xấu nhất.",
    "it301-final": "Mô hình hóa đường đi giữa các điểm trong khuôn viên bằng đồ thị. Cài bộ tìm đường ít cạnh nhất, cho biết hành vi khi không có đường đi và nộp một bộ dữ liệu nhỏ để giảng viên tái hiện.",
    "it201-bt1": "Đọc danh sách điểm nhập dưới dạng chuỗi, loại khoảng trắng và phân loại giá trị sai định dạng. Nộp mã, đầu vào mô phỏng và kết quả cho danh sách rỗng, dữ liệu sai kiểu và điểm đúng ngưỡng.",
    "it201-bt2": "Viết các hàm đọc, lọc và tổng hợp điểm, tách xử lý dữ liệu khỏi hiển thị. Nộp mã và kiểm thử xác nhận hành vi với đầu vào rỗng, giá trị thiếu và danh sách hợp lệ.",
    "it201-bt3": "Làm sạch một bảng CSV mô phỏng có dòng trùng, giá trị thiếu và cột sai kiểu. Nộp notebook hoặc script, bảng đầu ra và bản đối chiếu số dòng ở mỗi bước.",
    "it201-final": "Đóng gói công cụ Data Cleaner có hướng dẫn chạy và hợp đồng đầu vào. Nộp một bộ dữ liệu mô phỏng, báo cáo quy tắc làm sạch và bộ pytest kiểm tra ca hợp lệ lẫn ngoại lệ.",
    "it401-bt1": "Khởi tạo repo Python nhỏ, cấu hình .gitignore phù hợp và tạo các commit có phạm vi rõ. Nộp lịch sử commit cùng giải thích tệp nào không được đưa vào repo và vì sao.",
    "it401-bt2": "Tạo hai nhánh cùng thay đổi hành vi của một hàm, sau đó giải quyết xung đột bằng cách giữ các yêu cầu tương thích. Nộp diff, lịch sử merge và kết quả chạy kiểm thử sau hợp nhất.",
    "it401-bt3": "Đối chiếu MIT, GPL và CC BY theo một tình huống nhóm phân phối mã nguồn cùng học liệu. Nộp bảng nghĩa vụ, lựa chọn cho từng loại tài nguyên và dòng ghi nhận nguồn mẫu.",
    "it401-team": "Phát triển CLI Task Tracker theo ba mốc: thiết lập repo, phát triển và review qua PR, phát hành kèm hướng dẫn chạy. Nộp bằng chứng từng mốc; mỗi thành viên giải thích một thay đổi và test tương ứng trong Viva.",
}

PRACTICE_SUBMISSIONS = {
    ("it201-bt1", 1): (
        "loc_diem.py",
        'def loc_diem(cac_dong):\n    diem = []\n    for dong in cac_dong:\n        try:\n            so = float(dong.strip())\n        except ValueError:\n            continue\n        if 5 <= so <= 10:\n            diem.append(so)\n    return diem\n\nassert loc_diem([" 5 ", "khuyet", "11", "8"]) == [5, 8]\nassert loc_diem([]) == []\n',
        "Em bỏ dòng không đọc được thành số và giữ cả điểm đúng ngưỡng 5. Hai assert kiểm tra dữ liệu lẫn lỗi và đầu vào rỗng.",
    ),
    ("it201-bt1", 6): (
        "phan_loai_diem.py",
        'def phan_loai(cac_dong):\n    hop_le, bi_loai = [], []\n    for vi_tri, dong in enumerate(cac_dong, start=1):\n        try:\n            so = float(dong.strip())\n        except ValueError:\n            bi_loai.append((vi_tri, "sai dinh dang"))\n            continue\n        if 5 <= so <= 10:\n            hop_le.append(so)\n        else:\n            bi_loai.append((vi_tri, "ngoai nguong"))\n    return hop_le, bi_loai\n\nassert phan_loai(["5", "", "4"])[1] == [(2, "sai dinh dang"), (3, "ngoai nguong")]\nassert phan_loai([]) == ([], [])\n',
        "Em giữ số dòng bị loại để đối chiếu dữ liệu nguồn, đồng thời tách lỗi định dạng khỏi giá trị không đạt ngưỡng.",
    ),
    ("it401-bt1", 1): (
        "nhat_ky_git.md",
        "# Nhật ký Git mô phỏng\n\n- Khởi tạo repository cho chương trình đọc điểm và thêm README hướng dẫn chạy.\n- Commit 1: docs: hướng dẫn nhập dữ liệu điểm.\n- Commit 2: test: thêm trường hợp danh sách rỗng.\n- Quy tắc bỏ qua: .venv/ và __pycache__/ vì có thể tái tạo; .env vì chứa cấu hình cục bộ. Giữ bảng dữ liệu mô phỏng cần cho kiểm thử.\n",
        "Em nộp nhật ký thao tác mô phỏng và giải thích vì sao giữ dữ liệu kiểm thử nhưng bỏ thư mục môi trường Python.",
    ),
    ("it401-bt1", 28): (
        "de_xuat_repo.md",
        "# Phiếu thực hành thiết lập repo mô phỏng\n\n- README: nêu cách khởi chạy CLI và một lệnh mẫu.\n- Commit 1: chore: thiết lập quy tắc bỏ qua tệp cục bộ.\n- Commit 2: feat: thêm lệnh tạo tác vụ với tên bắt buộc.\n- Kiểm tra: dữ liệu tác vụ cục bộ không được stage; tệp test và README vẫn xuất hiện trong diff.\n",
        "Em tách cấu hình repo và tính năng đầu tiên thành hai thay đổi riêng, đồng thời ghi cách kiểm tra tệp dữ liệu cục bộ trong diff.",
    ),
}


async def seed_p1(assets_dir: Path, anchor: datetime) -> dict:
    transformed = assets_dir / "transformed"
    synthetic = assets_dir / "synthetic"
    pw_hash = hash_password(DEMO_PASS)

    async with AsyncSessionLocal() as db:
        # 1. Lecturer & 30 Students
        teacher = (await db.execute(select(User).where(User.email == "olp.gv01@example.com"))).scalar_one_or_none()
        assert teacher is not None, "Run P0 first before P1!"

        students: dict[int, User] = {}
        for idx, email, full_name, _persona, _target in STUDENT_SPECS:
            u = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
            if u is None:
                u = User(
                    id=p1id(f"user:olp.sv{idx:02d}"),
                    email=email,
                    user_code=f"OLP-SV{idx:03d}",
                    full_name=full_name,
                    password_hash=pw_hash,
                    system_role="USER",
                    is_active=True,
                )
                db.add(u)
                await db.flush()
            students[idx] = u

        # 2. Courses (IT301 exists from P0; create IT201 & IT401)
        it301 = (await db.execute(select(Course).where(Course.course_code == "IT301", Course.section_code == "OLP01"))).scalar_one()

        it201 = (await db.execute(select(Course).where(Course.course_code == "IT201", Course.section_code == "OLP01"))).scalar_one_or_none()
        if it201 is None:
            it201 = Course(
                id=p1id("course:IT201:OLP01"),
                course_code="IT201",
                section_code="OLP01",
                name="Lập trình Python",
                semester="HK1-2026-2027",
                credits=3,
                grading_scheme="SCALE_10",
                start_date=(anchor - timedelta(days=45)).date(),
                end_date=(anchor + timedelta(days=75)).date(),
                syllabus_text=(
                    "<h2>Nội dung đề cương</h2><p>Học phần dành cho sinh viên mới học lập trình. Người học đi từ biểu thức Python đến một quy trình làm sạch dữ liệu có thể tái lập, biết kiểm tra đầu vào và diễn giải kết quả thay vì chỉ chạy được chương trình.</p>"
                    "<p>Tám chương lần lượt giới thiệu môi trường Python và Jupyter, kiểu dữ liệu, hàm tích hợp, danh sách và vòng lặp, điều kiện, hàm và phạm vi biến, dữ liệu bảng với Pandas, rồi gỡ lỗi và kiểm thử. Bài tổng hợp sử dụng CSV mô phỏng có giá trị thiếu và dòng không hợp lệ.</p>"
                    "<h2>Phương pháp và đánh giá</h2><p>Chuyên cần chiếm 10%; bài tập 30%; giữa kỳ 20%; cuối kỳ 40%. Bài thực hành nộp mã và các ca kiểm thử minh họa cách xử lý dữ liệu sai. Học liệu được chuyển soạn từ Software Carpentry theo CC BY 4.0.</p>"
                ),
                join_code="OLP201",
                is_enrollment_open=True,
                is_template=False,
                status=CourseStatus.PUBLISHED.value,
                created_by=teacher.id,
            )
            db.add(it201)

        it401 = (await db.execute(select(Course).where(Course.course_code == "IT401", Course.section_code == "OLP01"))).scalar_one_or_none()
        if it401 is None:
            it401 = Course(
                id=p1id("course:IT401:OLP01"),
                course_code="IT401",
                section_code="OLP01",
                name="Quản lý phiên bản và phát triển phần mềm",
                semester="HK1-2026-2027",
                credits=3,
                grading_scheme="SCALE_10",
                start_date=(anchor - timedelta(days=45)).date(),
                end_date=(anchor + timedelta(days=75)).date(),
                syllabus_text=(
                    "<h2>Nội dung đề cương</h2><p>Học phần yêu cầu sinh viên đã biết lập trình cơ bản và làm việc với tệp trên dòng lệnh. Mục tiêu là quản lý thay đổi có thể truy vết và phối hợp nhóm thông qua commit, nhánh, Pull Request và review.</p>"
                    "<p>Tám chương lần lượt đi qua tổng quan Git, khởi tạo repository, lịch sử thay đổi, tệp bỏ qua và remote, cộng tác qua Pull Request, xử lý xung đột, giấy phép nguồn mở và đồ án nhóm. Đồ án CLI Task Tracker gắn ba mốc thiết lập repo, phát triển qua PR và phát hành kèm Viva.</p>"
                    "<h2>Phương pháp và đánh giá</h2><p>Chuyên cần chiếm 10%; bài tập 30%; giữa kỳ 20%; cuối kỳ 40%. Điểm đồ án dựa trên sản phẩm, dấu vết review và phần giải thích đóng góp cá nhân. Học liệu được chuyển soạn từ Software Carpentry theo CC BY 4.0.</p>"
                ),
                join_code="OLP401",
                is_enrollment_open=True,
                is_template=False,
                status=CourseStatus.PUBLISHED.value,
                created_by=teacher.id,
            )
            db.add(it401)
        await db.flush()

        # 3. Enrollments
        async def ensure_enroll(course_obj: Course, user_obj: User, role: str):
            existing = (await db.execute(
                select(CourseEnrollment).where(
                    CourseEnrollment.course_id == course_obj.id,
                    CourseEnrollment.user_id == user_obj.id,
                )
            )).scalar_one_or_none()
            if existing is None:
                db.add(CourseEnrollment(
                    id=p1id(f"enroll:{course_obj.course_code}:{user_obj.id}"),
                    course_id=course_obj.id,
                    user_id=user_obj.id,
                    contextual_role=role,
                    enrollment_status=EnrollmentStatus.ACTIVE.value,
                    enrolled_at=anchor - timedelta(days=42),
                ))

        for idx in range(1, 31):
            await ensure_enroll(it301, students[idx], ContextualRole.STUDENT.value)

        await ensure_enroll(it201, teacher, ContextualRole.INSTRUCTOR.value)
        for idx in range(1, 21):
            await ensure_enroll(it201, students[idx], ContextualRole.STUDENT.value)

        await ensure_enroll(it401, teacher, ContextualRole.INSTRUCTOR.value)
        for idx in list(range(1, 11)) + list(range(26, 31)):
            await ensure_enroll(it401, students[idx], ContextualRole.STUDENT.value)
        await db.flush()

        # 4. Learning Objectives (IT201: 5, IT401: 5 -> total 16 with IT301's 6)
        lo_map: dict[str, dict[str, LearningObjective]] = {"IT301": {}, "IT201": {}, "IT401": {}}
        for lo_row in (await db.execute(select(LearningObjective).where(LearningObjective.course_id == it301.id))).scalars():
            lo_map["IT301"][lo_row.code] = lo_row

        it201_los = [
            ("LO1", "Sử dụng biến, kiểu dữ liệu cơ bản và biểu thức Python", BloomLevel.UNDERSTAND.value, 1),
            ("LO2", "Áp dụng điều kiện, vòng lặp và thư viện chuẩn để lọc danh sách điểm theo ngưỡng. Kiểm tra đầu vào rỗng, giá trị đúng ngưỡng và dữ liệu ngoài miền cho phép.", BloomLevel.APPLY.value, 2),
            ("LO3", "Tách chương trình thành các hàm có đầu vào và giá trị trả về rõ ràng. Giải thích phạm vi biến và chứng minh một hàm xử lý dữ liệu có thể kiểm thử độc lập.", BloomLevel.APPLY.value, 3),
            ("LO4", "Đọc bảng CSV mô phỏng bằng Pandas, phát hiện giá trị thiếu và sai kiểu, rồi tạo bảng đã làm sạch. Giải thích quy tắc xử lý và đối chiếu số dòng trước và sau biến đổi.", BloomLevel.ANALYZE.value, 4),
            ("LO5", "Viết kiểm thử đơn vị pytest và tuân thủ PEP 8", BloomLevel.EVALUATE.value, 5),
        ]
        it401_los = [
            ("LO1", "Giải thích nguyên lý quản lý phiên bản phân tán Git", BloomLevel.UNDERSTAND.value, 1),
            ("LO2", "Thực hiện chu trình commit, diff, .gitignore và đồng bộ remote", BloomLevel.APPLY.value, 2),
            ("LO3", "Tách thay đổi theo nhánh, mở Pull Request mô tả hành vi cần đạt và cách tái hiện. Review bằng một ví dụ đầu vào và xác nhận kết quả kiểm thử sau khi tác giả cập nhật.", BloomLevel.APPLY.value, 3),
            ("LO4", "Phân tích hai thay đổi xung đột trên cùng đoạn mã, chọn kết quả giữ đúng hành vi và chạy lại kiểm thử. Giải thích giấy phép phù hợp với cách nhóm phân phối sản phẩm và tái sử dụng tài nguyên.", BloomLevel.EVALUATE.value, 4),
            ("LO5", "Bảo vệ một đóng góp cá nhân bằng liên kết giữa commit, Pull Request, ca kiểm thử và phiên bản phát hành. Trong Viva, giải thích quyết định kỹ thuật và phần việc có thể xác minh từ nộp phẩm.", BloomLevel.CREATE.value, 5),
        ]
        for c_obj, lo_defs in [(it201, it201_los), (it401, it401_los)]:
            for code, desc, bloom, oidx in lo_defs:
                lid = p1id(f"lo:{c_obj.course_code}:{code}")
                lo = await db.get(LearningObjective, lid)
                if lo is None:
                    lo = LearningObjective(
                        id=lid, course_id=c_obj.id, code=code, description=desc,
                        bloom_level=bloom, order_index=oidx,
                    )
                    db.add(lo)
                    await db.flush()
                lo_map[c_obj.course_code][code] = lo

        # 5. Modules & Materials (24 modules, 34 materials total)
        async def seed_course_modules_materials(c_obj: Course, subdir: str, mod_defs: list, mat_defs: list):
            mods = {}
            for m in (await db.execute(select(LearningModule).where(LearningModule.course_id == c_obj.id))).scalars():
                mods[m.order_index] = m
            for order_idx, title in mod_defs:
                if order_idx not in mods:
                    mid = p1id(f"mod:{c_obj.course_code}:{order_idx}")
                    m = LearningModule(
                        id=mid, course_id=c_obj.id, title=title,
                        order_index=order_idx, is_published=True,
                        prerequisite_module_id=(
                            mods[7].id if c_obj.course_code == "IT301" and order_idx == 8 else None
                        ),
                        created_at=anchor - timedelta(days=25),
                    )
                    db.add(m)
                    await db.flush()
                    mods[order_idx] = m
            for mod_idx, fname, mtype, title, lo_code, mins in mat_defs:
                mat_id = p1id(f"mat:{c_obj.course_code}:{fname}")
                mat = await db.get(LearningMaterial, mat_id)
                src = transformed / subdir / fname
                f_url, changed = copy_to_upload_materials(src, f"p1-{c_obj.course_code}-{fname}")
                if mat is None:
                    db.add(LearningMaterial(
                        id=mat_id,
                        module_id=mods[mod_idx].id,
                        lo_id=lo_map[c_obj.course_code][lo_code].id,
                        title=title,
                        material_type=mtype,
                        file_url=f_url,
                        is_mandatory=fname not in {"ch6-bst-notes.md", "git-ch7-open-science.pdf"},
                        est_duration_minutes=mins,
                        is_published=True,
                        created_at=anchor - timedelta(days=20),
                    ))
                elif changed or mat.file_url != f_url:
                    mat.file_url = f_url
                    mat.sections_cache = None

        await seed_course_modules_materials(it301, "it301", IT301_EXTRA_MODULES, IT301_EXTRA_MATERIALS)
        await seed_course_modules_materials(it201, "it201", IT201_MODULES, IT201_MATERIALS)
        await seed_course_modules_materials(it401, "it401", IT401_MODULES, IT401_MATERIALS)
        await db.flush()

        for code, objectives in lo_map.items():
            await seed_document_checkpoints(db, code, objectives, anchor)

        # 6. Gradebook Categories, Groups & Columns for IT201 and IT401 (30/10/20/40)
        gb_cols: dict[str, dict[str, GradebookColumn]] = {}
        weights = {"assignments": Decimal("30.00"), "attendance": Decimal("10.00"), "midterm": Decimal("20.00"), "final": Decimal("40.00")}
        for c_obj in (it201, it401):
            gb_cols[c_obj.course_code] = {}
            cats = (await db.execute(select(CourseGradebookCategory).where(CourseGradebookCategory.course_id == c_obj.id))).scalars().all()
            for c in cats:
                if c.category_key in weights:
                    c.weight_percent = weights[c.category_key]
                    c.is_active = True

            for ck, gname in [("assignments", "Bài tập thực hành"), ("attendance", "Chuyên cần"), ("midterm", "Kiểm tra giữa kỳ"), ("final", "Đồ án / Thi cuối kỳ")]:
                gid_grp = p1id(f"gb_grp:{c_obj.course_code}:{ck}")
                grp = await db.get(GradebookGroup, gid_grp)
                if grp is None:
                    grp = GradebookGroup(
                        id=gid_grp, course_id=c_obj.id, category_key=ck,
                        group_name=gname, weight_percent=Decimal("100.00"),
                        distribution_mode="EQUAL", is_active=True,
                    )
                    db.add(grp)
                    await db.flush()
                if ck != "attendance":
                    col_id = p1id(f"gb_col:{c_obj.course_code}:{ck}")
                    col = await db.get(GradebookColumn, col_id)
                    if col is None:
                        itype = "EXAMINATION" if ck == "midterm" else "MANUAL"
                        col = GradebookColumn(
                            id=col_id, course_id=c_obj.id, group_id=grp.id,
                            item_type=itype, item_id=None,
                            title=f"{c_obj.course_code} {gname}",
                            max_points=Decimal("10.00"), is_active=True,
                        )
                        db.add(col)
                        await db.flush()
                    gb_cols[c_obj.course_code][ck] = col

        # 7. Attendance Sessions (14 total: IT301 +5 -> 6, IT201 4, IT401 4) + Leave Requests
        async def seed_attendance_sessions(c_obj: Course, start_idx: int, end_idx: int, stu_indices: list[int]):
            for s_num in range(start_idx, end_idx + 1):
                sess_id = p1id(f"att_sess:{c_obj.course_code}:s{s_num}")
                stored_schedule = await db.scalar(
                    text("SELECT scheduled_at FROM attendance.sessions WHERE id=:id"), {"id": sess_id}
                )
                if stored_schedule is None:
                    sched = anchor - timedelta(days=35 - s_num * 5)
                    closed = sched + timedelta(minutes=15)
                    await db.execute(text("""
                        INSERT INTO attendance.sessions (id, course_id, title, session_date, scheduled_at, status, duration_seconds, rotation_seconds, opened_by, opened_at, closed_at, starts_at, valid_until)
                        VALUES (:id, :cid, :title, :sdate, :sched, 'CLOSED', 300, 30, :opened_by, :sched, :closed, :sched, :closed)
                    """), {"id": sess_id, "cid": c_obj.id, "title": f"Buổi {s_num}: Thực hành {c_obj.course_code}", "sdate": sched.date(), "sched": sched, "closed": closed, "opened_by": teacher.id})
                else:
                    sched = stored_schedule
                for idx in stu_indices:
                    persona = STUDENT_SPECS[idx - 1][3]
                    st = "ABSENT_UNEXCUSED" if persona == "F" else ("LATE" if persona == "E" and s_num % 2 == 0 else "PRESENT")
                    rec_id = p1id(f"att_rec:{c_obj.course_code}:s{s_num}:sv{idx}")
                    await db.execute(text("""
                        INSERT INTO attendance.records (id, session_id, student_id, course_id, status, check_in_method, checked_in_at, updated_by)
                        VALUES (:id, :sid, :uid, :cid, :st, 'MANUAL', :cat, :actor)
                        ON CONFLICT (session_id, student_id) DO NOTHING
                    """), {"id": rec_id, "sid": sess_id, "uid": students[idx].id, "cid": c_obj.id, "st": st, "cat": sched + timedelta(minutes=10 if st == "LATE" else 2) if st != "ABSENT_UNEXCUSED" else None, "actor": teacher.id})

        await seed_attendance_sessions(it301, 2, 6, list(range(1, 31)))
        await seed_attendance_sessions(it201, 1, 4, list(range(1, 21)))
        await seed_attendance_sessions(it401, 1, 4, list(range(1, 11)) + list(range(26, 31)))

        await db.execute(text("""
            INSERT INTO attendance.leave_requests (id, session_id, student_id, reason, status, reviewed_by, review_note)
            VALUES (:id, :sid, :uid, :reason, 'APPROVED', :rb, 'Đã duyệt đơn nghỉ phép có minh chứng.')
            ON CONFLICT (session_id, student_id) WHERE status IN ('PENDING','APPROVED') DO NOTHING
        """), {
            "id": p1id("leave:it301:sv15"),
            "sid": p1id("att_sess:IT301:s2"),
            "uid": students[15].id,
            "reason": "Tham gia kỳ thi Olympic Tin học cấp trường.",
            "rb": teacher.id,
        })
        await db.execute(text("""
            INSERT INTO attendance.leave_requests (id, session_id, student_id, reason, status)
            VALUES (:id, :sid, :uid, :reason, 'PENDING')
            ON CONFLICT (session_id, student_id) WHERE status IN ('PENDING','APPROVED') DO NOTHING
        """), {
            "id": p1id("leave:it401:sv26"),
            "sid": p1id("att_sess:IT401:s4"),
            "uid": students[26].id,
            "reason": "Xin phép nghỉ buổi 4 vì lý do sức khỏe.",
        })

        for c_obj in (it301, it201, it401):
            await sync_attendance_grade(db, c_obj.id, teacher)

        # 8. Question banks and compact, authored demo exams
        async def seed_quiz_bundle(c_obj: Course, q_slug: str, title: str, stu_indices: list[int], gb_col: GradebookColumn | None):
            bank_id = p1id(f"qbank:{q_slug}")
            if await db.get(QuestionBank, bank_id) is None:
                db.add(QuestionBank(id=bank_id, course_id=c_obj.id, category_name=f"Ngân hàng {c_obj.course_code} - {q_slug}"))
            folder_id = p1id(f"qfold:{q_slug}")
            if await db.get(QuestionFolder, folder_id) is None:
                db.add(QuestionFolder(id=folder_id, course_id=c_obj.id, folder_name=title, created_by=teacher.id))
            quiz_id = p1id(f"quiz:{q_slug}")
            quiz = await db.get(Quiz, quiz_id)
            if quiz is None:
                quiz = Quiz(
                    id=quiz_id, course_id=c_obj.id, title=title,
                    time_limit_mins=30, created_by=teacher.id,
                    available_from=anchor - timedelta(days=14), available_until=anchor + timedelta(days=14),
                    status=QuizStatus.PUBLISHED.value,
                    security_mode=(
                        SecurityMode.CONTROLLED.value if q_slug == "it301-final" else SecurityMode.PRACTICE.value
                    ),
                    grade_release_policy=(
                        GradeReleasePolicy.MANUAL.value if q_slug == "it301-final" else GradeReleasePolicy.IMMEDIATE.value
                    ),
                    late_entry_minutes=10 if q_slug == "it301-final" else 0,
                    is_ai_locked=q_slug == "it301-final",
                    max_attempts=1,
                )
                db.add(quiz)
                await db.flush()
            items = QUIZ_ITEMS[q_slug]
            q_count = len(items)
            q_objs = []
            for qi, (lo_code, prompt, correct, wrong_one, wrong_two, explanation) in enumerate(items, 1):
                choices = [correct, wrong_one, wrong_two]
                offset = qi % len(choices)
                choices = choices[offset:] + choices[:offset]
                qid = p1id(f"q:{q_slug}:{qi}")
                qobj = await db.get(Question, qid)
                if qobj is None:
                    qobj = Question(
                        id=qid, bank_id=bank_id, folder_id=folder_id,
                        question_type=QuestionType.MULTIPLE_CHOICE.value,
                        difficulty="medium", bloom_level="ANALYZE" if qi % 2 == 0 else "REMEMBER",
                        question_text=prompt,
                        options=[
                            {"key": key, "text": choice, "is_correct": choice == correct}
                            for key, choice in zip("ABC", choices)
                        ],
                        explanation=explanation,
                    )
                    db.add(qobj)
                    await db.flush()
                    await db.execute(
                        text("INSERT INTO examination.question_learning_objectives (question_id, lo_id) VALUES (:q, :l) ON CONFLICT DO NOTHING"),
                        {"q": qobj.id, "l": lo_map[c_obj.course_code][lo_code].id},
                    )
                q_objs.append(qobj)
                qq_id = p1id(f"qq:{q_slug}:{qi}")
                if await db.get(QuizQuestion, qq_id) is None:
                    db.add(QuizQuestion(
                        id=qq_id, quiz_id=quiz.id, question_id=qobj.id,
                        lo_id=lo_map[c_obj.course_code][lo_code].id,
                        question_order=qi, question_type=qobj.question_type,
                        question_text_snapshot=qobj.question_text, options_snapshot=qobj.options,
                        explanation_snapshot=qobj.explanation, default_points=Decimal("1.00"),
                        bloom_level=qobj.bloom_level,
                    ))
            await db.flush()

            for idx in stu_indices:
                persona = STUDENT_SPECS[idx - 1][3]
                if persona == "F":
                    continue
                target_score = STUDENT_SPECS[idx - 1][4]
                n_corr = max(1, min(q_count, round(target_score / 10.0 * q_count)))
                sub_id = p1id(f"qsub:{q_slug}:sv{idx}")
                if await db.get(QuizSubmission, sub_id) is None:
                    ans_map = {
                        str(p1id(f"qaq:{q_slug}:sv{idx}:{question_order}")): (
                            next(option["key"] for option in question.options
                                 if option["is_correct"] == (question_order <= n_corr))
                        )
                        for question_order, question in enumerate(q_objs, 1)
                    }
                    score_10 = Decimal(str(round(n_corr / q_count * 10.0, 2)))
                    db.add(QuizSubmission(
                        id=sub_id, quiz_id=quiz.id, user_id=students[idx].id, attempt_number=1,
                        started_at=anchor - timedelta(days=8, minutes=18), submitted_at=anchor - timedelta(days=8),
                        student_answers=ans_map, auto_score=score_10, final_score=score_10,
                        status=SubmissionStatus.FINALIZED.value,
                    ))
                    await db.flush()
                    for qi_idx, qobj in enumerate(q_objs, 1):
                        qqa_id = p1id(f"qaq:{q_slug}:sv{idx}:{qi_idx}")
                        if await db.get(QuizAttemptQuestion, qqa_id) is None:
                            db.add(QuizAttemptQuestion(
                                id=qqa_id, submission_id=sub_id, quiz_question_id=p1id(f"qq:{q_slug}:{qi_idx}"),
                                question_id=qobj.id, lo_id=lo_map[c_obj.course_code][items[qi_idx - 1][0]].id,
                                question_order=qi_idx, question_type=qobj.question_type,
                                question_text=qobj.question_text, options_snapshot=qobj.options,
                                explanation_snapshot=qobj.explanation, default_points=Decimal("1.00"),
                                bloom_level=qobj.bloom_level,
                            ))
                if gb_col is not None:
                    gid = p1id(f"grade:{gb_col.id}:sv{idx}")
                    if await db.get(Grade, gid) is None:
                        db.add(Grade(
                            id=gid, column_id=gb_col.id, user_id=students[idx].id,
                            official_score=Decimal(str(round(n_corr / q_count * 10.0, 2))),
                            source_type="SYSTEM", graded_by=teacher.id, graded_at=anchor - timedelta(days=8),
                        ))

        await seed_quiz_bundle(it301, "it301-final", "Kiểm tra Cuối kỳ: Hashing, BST & Đồ thị", list(range(1, 31)), None)
        await seed_quiz_bundle(it201, "it201-midterm", "Kiểm tra Giữa kỳ Python: Kiểu dữ liệu & Hàm", list(range(1, 21)), gb_cols["IT201"]["midterm"])
        await seed_quiz_bundle(it401, "it401-midterm", "Kiểm tra Giữa kỳ Git: Branching & Merge", list(range(1, 11)) + list(range(26, 31)), gb_cols["IT401"]["midterm"])

        # 9. Assignments & Rubrics (11 new assignments + 9 new rubrics -> 12 Assignments, 10 Rubrics)
        EXTRA_ASSIGNMENTS = [
            (it301, "it301-bt1", "BT1: Cài đặt ArrayStack & LinkedList", "standard", False, "ASSIGNMENT", True),
            (it301, "it301-bt3", "BT3: Bảng băm & Cây tìm kiếm nhị phân", "standard", False, "ASSIGNMENT", True),
            (it301, "it301-final", "Đồ án Cuối kỳ IT301: Ứng dụng Đồ thị", "standard", False, "FINAL", True),
            (it201, "it201-bt1", "BT1: Xử lý chuỗi & List cơ bản", "standard", False, "ASSIGNMENT", True),
            (it201, "it201-bt2", "BT2: Viết hàm & Thống kê điểm Python", "standard", False, "ASSIGNMENT", True),
            (it201, "it201-bt3", "BT3: Làm sạch dữ liệu bảng với Pandas", "standard", False, "ASSIGNMENT", True),
            (it201, "it201-final", "Đồ án Cuối kỳ IT201: Data Cleaner & Pytest", "standard", False, "FINAL", True),
            (it401, "it401-bt1", "BT1: Khởi tạo Git Repo & .gitignore", "standard", False, "ASSIGNMENT", False),
            (it401, "it401-bt2", "BT2: Xử lý Merge Conflict thực hành", "standard", False, "ASSIGNMENT", True),
            (it401, "it401-bt3", "BT3: Đánh giá Giấy phép Nguồn mở", "standard", False, "ASSIGNMENT", False),
            (it401, "it401-team", "Đồ án Nhóm IT401: CLI Task Tracker (GitHub + Viva Nhóm)", "group_project", True, "FINAL", True),
        ]
        assign_objs: dict[str, Assignment] = {}
        for c_obj, slug, title, atype, is_grp, gcat, has_rubric in EXTRA_ASSIGNMENTS:
            aid = p1id(f"assign:{slug}")
            a = await db.get(Assignment, aid)
            if a is None:
                a = Assignment(
                    id=aid, course_id=c_obj.id, title=title,
                    instructions=ASSIGNMENT_INSTRUCTIONS[slug],
                    submission_type="HYBRID" if atype == "group_project" or "final" in slug or "bt2" in slug else "FILE_UPLOAD",
                    is_group_assignment=is_grp, assignment_type=atype,
                    is_peer_review_required=is_grp, is_graded=True, grade_category=gcat,
                    max_points=Decimal("10.00"), due_date=anchor + timedelta(days=5),
                    is_viva_required=True, viva_question_count=3, viva_difficulty="MEDIUM",
                    ai_policy_level="YELLOW", is_published=True, created_by=teacher.id,
                )
                db.add(a)
                await db.flush()
            assign_objs[slug] = a
            if has_rubric:
                rid = p1id(f"rubric:{slug}")
                if await db.get(Rubric, rid) is None:
                    db.add(Rubric(id=rid, assignment_id=a.id, title=f"Rubric {title}", total_points=Decimal("10.00"), is_frozen=False, version=1))
                    await db.flush()
                    db.add(RubricCriteria(
                        id=p1id(f"rcrit:{slug}:1"), rubric_id=rid, lo_id=lo_map[c_obj.course_code]["LO3"].id,
                        title="Cài đặt & Kiểm thử đúng chức năng", max_points=Decimal("5.00"), order_index=1,
                        rating_levels=[
                            {"level": "EXCELLENT", "label": "Xuất sắc", "description": "Đạt toàn bộ test", "points": 5.0},
                            {"level": "GOOD", "label": "Tốt", "description": "Đạt cơ bản", "points": 3.75},
                            {"level": "PROFICIENT", "label": "Đạt", "description": "Chạy được", "points": 2.5},
                            {"level": "INSUFFICIENT", "label": "Chưa đạt", "description": "Lỗi", "points": 0.5},
                        ],
                    ))
                    db.add(RubricCriteria(
                        id=p1id(f"rcrit:{slug}:2"), rubric_id=rid, lo_id=lo_map[c_obj.course_code]["LO5"].id,
                        title="Bảo vệ Viva & Giải thích mã nguồn", max_points=Decimal("5.00"), order_index=2,
                        rating_levels=[
                            {"level": "EXCELLENT", "label": "Xuất sắc", "description": "Giải thích sâu", "points": 5.0},
                            {"level": "GOOD", "label": "Tốt", "description": "Hiểu rõ", "points": 3.75},
                            {"level": "PROFICIENT", "label": "Đạt", "description": "Nắm ý chính", "points": 2.5},
                            {"level": "INSUFFICIENT", "label": "Chưa đạt", "description": "Không giải thích được", "points": 0.5},
                        ],
                    ))
        await db.flush()

        # 10. TV3 Group Project in IT401 (Milestones, Topics, Groups, Members, Submissions, PeerReview, VivaMemberSession)
        team_assign = assign_objs["it401-team"]
        m1_id, m2_id, m3_id = p1id("ms:it401:m1"), p1id("ms:it401:m2"), p1id("ms:it401:m3")
        milestones = [
            (m1_id, "M1: Khởi tạo Repo & .gitignore", Decimal("20.00"), 1, anchor - timedelta(days=14)),
            (m2_id, "M2: Feature Branch, PR & Peer Review", Decimal("40.00"), 2, anchor - timedelta(days=5)),
            (m3_id, "M3: Release v1.0 & Bảo vệ Viva Nhóm", Decimal("40.00"), 3, anchor + timedelta(days=5)),
        ]
        for mid, mtitle, mw, mord, mdue in milestones:
            if await db.get(AssignmentMilestone, mid) is None:
                db.add(AssignmentMilestone(
                    id=mid, assignment_id=team_assign.id, title=mtitle, weight_percent=mw,
                    due_date=mdue, sort_order=mord, is_viva_required=(mord == 3),
                    grade_category="FINAL", is_graded=True,
                ))

        topics = [
            (p1id("topic:it401:1"), "TOP-01", "CLI Task Tracker (Python + Pytest)", "Xây dựng ứng dụng dòng lệnh quản lý công việc với Git Flow."),
            (p1id("topic:it401:2"), "TOP-02", "Markdown Static Site Builder", "Trình tạo trang tĩnh đơn giản hỗ trợ CI kiểm tra link."),
            (p1id("topic:it401:3"), "TOP-03", "CSV Grade Analyzer CLI", "Công cụ thống kê điểm sinh viên và xuất báo cáo."),
        ]
        for tid, tcode, ttitle, tdesc in topics:
            if await db.get(ProjectTopic, tid) is None:
                db.add(ProjectTopic(
                    id=tid, assignment_id=team_assign.id, topic_code=tcode,
                    title=ttitle, description=tdesc, max_groups=2, current_groups_count=1, is_active=True,
                ))
        await db.flush()

        groups_spec = [
            (p1id("grp:it401:1"), "Nhóm 1 — Alpha", "ALP01", topics[2][0], students[1], [1, 2, 3]),
            (p1id("grp:it401:2"), "Nhóm 2 — Beta", "BET02", topics[1][0], students[6], [6, 7, 8]),
            (p1id("grp:it401:3"), "Nhóm 3 — Persona G (Collaborative)", "PERG3", topics[0][0], students[28], [28, 29, 30]),
        ]
        for gid, gname, jcode, tid, leader, mem_indices in groups_spec:
            if await db.get(StudentGroup, gid) is None:
                db.add(StudentGroup(
                    id=gid, assignment_id=team_assign.id, group_name=gname, join_code=jcode,
                    topic_id=tid, leader_student_id=leader.id, is_finalized=True,
                ))
                await db.flush()
            for midx in mem_indices:
                gmid = p1id(f"gmem:{gid}:{midx}")
                if await db.get(GroupMember, gmid) is None:
                    db.add(GroupMember(
                        id=gmid, group_id=gid, student_id=students[midx].id,
                        role="LEADER" if students[midx].id == leader.id else "MEMBER",
                    ))
        await db.flush()

        g3_id = p1id("grp:it401:3")
        g3_zip = synthetic / "it401-team-project.zip"
        g3_furl, g3_bytes, g3_sha = copy_to_upload_submissions(g3_zip, "p1-it401-team-g3")

        g3_pledge_id = p1id("pledge:it401-team:sv28")
        if await db.get(IntegrityPledge, g3_pledge_id) is None:
            db.add(IntegrityPledge(
                id=g3_pledge_id, assignment_id=team_assign.id, user_id=students[28].id,
                ai_policy_level="YELLOW", self_contribution_pct=85,
                signed_at=anchor - timedelta(days=15, minutes=5),
                ai_disclosure_snapshot={"self_contribution_pct": 85, "tools_used": ["GitHub Copilot"]},
                current_hash=hashlib.sha256(b"p1-it401-team-g3").hexdigest(),
            ))

        beneficiaries = [str(students[index].id) for index in (28, 29, 30)]
        milestone_evidence = (
            (m1_id, 1, 15, "Thiết lập repo", (
                "# Biên bản M1 — mô phỏng\n\n"
                "Nhóm chọn Python và pytest cho CLI Task Tracker. README mô tả cách chạy. "
                "Quy tắc .gitignore được đề xuất cho .venv/, __pycache__/ và tệp dữ liệu tác vụ cục bộ. "
                "Tệp kiểm thử và LICENSE được giữ trong phạm vi nộp."
            )),
            (m2_id, 2, 6, "Review chức năng CLI", (
                "# Biên bản M2 — mô phỏng\n\n"
                "Phạm vi review gồm thao tác thêm và hoàn tất tác vụ trong cli_tracker.py. "
                "Reviewer yêu cầu kiểm tra danh sách ban đầu rỗng, thứ tự hiển thị và thao tác với ID chưa tồn tại. "
                "Đối chiếu kết quả với test_cli.py trong nộp phẩm phát hành."
            )),
        )
        for milestone_id, number, days_before, title, content in milestone_evidence:
            submission_id = p1id(f"sub:it401-team:g3:m{number}")
            if await db.get(AssignmentSubmission, submission_id) is None:
                source = synthetic / f"it401-g3-m{number}.md"
                source.write_text(content, encoding="utf-8")
                submission = AssignmentSubmission(
                    id=submission_id, assignment_id=team_assign.id, user_id=students[28].id,
                    milestone_id=milestone_id, group_id=g3_id, version=1,
                    group_beneficiary_snapshot=beneficiaries,
                    project_title=f"CLI Task Tracker — M{number}: {title}",
                    comments="Biên bản tiến độ mô phỏng của Nhóm 3.",
                    ai_disclosure_data={"self_contribution_pct": 85, "tools_used": ["GitHub Copilot"]},
                    self_contribution_pct=85, is_pledge_signed=True,
                    submitted_at=anchor - timedelta(days=days_before), status="SUBMITTED",
                )
                db.add(submission)
                await db.flush()
                await seed_submission_artifact(db, submission, source, "text/markdown")

        g3_sub_id = p1id("sub:it401-team:g3")
        if await db.get(AssignmentSubmission, g3_sub_id) is None:
            db.add(AssignmentSubmission(
                id=g3_sub_id, assignment_id=team_assign.id, user_id=students[28].id,
                milestone_id=m3_id, group_id=g3_id, version=1,
                group_beneficiary_snapshot=beneficiaries,
                project_title="CLI Task Tracker — Nhóm 3 (Persona G)",
                file_url=g3_furl,
                comments="Nộp bản phát hành mô phỏng gồm mã CLI, kiểm thử, README và giấy phép MIT.",
                ai_disclosure_data={"self_contribution_pct": 85, "tools_used": ["GitHub Copilot"]},
                self_contribution_pct=85, is_pledge_signed=True,
                submitted_at=anchor - timedelta(days=1), status="VIVA_COMPLETED",
            ))
            await db.flush()
            db.add(SubmissionArtifact(
                id=p1id("art:it401-team:g3"), submission_id=g3_sub_id,
                artifact_type="FILE", storage_key=g3_furl, original_name="it401-team-project.zip",
                media_type="application/zip", byte_size=g3_bytes,
                sha256_checksum=g3_sha, scan_status="CLEAN",
            ))
            db.add(SubmissionSummary(
                id=p1id("sum:it401-team:g3"), submission_id=g3_sub_id,
                submission_version=1, input_digest_sha256=g3_sha,
                summary_text="Bản nộp mô phỏng CLI Task Tracker gồm cli_tracker.py, test_cli.py, README và giấy phép MIT.",
                digest_type="CODE",
                summary_metadata={"files": ["cli_tracker.py", "test_cli.py", "LICENSE", "README.md"], "loc": 45},
                provider_model="repomix-offline-snapshot", prompt_version="v1", status="COMPLETED",
            ))
            await db.flush()

        pr_pairs = [(28, 29, 9.0), (28, 30, 8.8), (29, 28, 9.2), (29, 30, 8.9), (30, 28, 9.1), (30, 29, 8.7)]
        for rev_i, ee_i, sc in pr_pairs:
            pr_id = p1id(f"peer:{m2_id}:{rev_i}:{ee_i}")
            if await db.get(PeerReview, pr_id) is None:
                db.add(PeerReview(
                    id=pr_id, assignment_id=team_assign.id, milestone_id=m2_id,
                    reviewer_id=students[rev_i].id, reviewee_id=students[ee_i].id,
                    criteria_scores_json={"collaboration": sc, "code_quality": sc},
                    total_score=Decimal(str(sc)),
                    comment="Thành viên tham gia review PR đúng hạn và viết test đầy đủ.",
                    submitted_at=anchor - timedelta(days=4),
                ))

        for midx in (28, 29, 30):
            vms_id = p1id(f"vms:{g3_sub_id}:{midx}")
            if await db.get(VivaMemberSession, vms_id) is None:
                db.add(VivaMemberSession(
                    id=vms_id, submission_id=g3_sub_id, student_id=students[midx].id,
                    submission_version=1, question_count=2, status="COMPLETED",
                    provider_model="adlas-viva-demo-fixture", prompt_version="v1.0",
                    started_at=anchor - timedelta(hours=12), completed_at=anchor - timedelta(hours=11),
                    sealed_at=anchor - timedelta(hours=11),
                    evidence_checksum=hashlib.sha256(f"vms-{midx}".encode()).hexdigest(),
                    questions_answers={
                        "q1": {
                            "question": "Vai trò cụ thể của bạn trong Pull Request và xử lý xung đột của nhóm là gì?",
                            "answer": f"Em phụ trách module cli_tracker và review PR cho đồng đội (SV{midx:02d}).",
                        },
                        "q2": {
                            "question": "Tại sao nhóm chọn MIT License cho dự án?",
                            "answer": "MIT cho phép tái sử dụng rộng rãi, đơn giản và tương thích với hệ sinh thái mã nguồn mở.",
                        },
                    },
                ))

        # 11. Gradebook scores for IT201 & IT401
        for idx in range(1, 21):
            sc = Decimal(str(STUDENT_SPECS[idx - 1][4]))
            for cname in ("assignments", "final"):
                col = gb_cols["IT201"][cname]
                gid = p1id(f"grade:{col.id}:sv{idx}")
                if await db.get(Grade, gid) is None:
                    db.add(Grade(id=gid, column_id=col.id, user_id=students[idx].id, official_score=sc, source_type="MANUAL", graded_by=teacher.id, graded_at=anchor - timedelta(days=2)))

        for idx in list(range(1, 11)) + list(range(26, 31)):
            persona = STUDENT_SPECS[idx - 1][3]
            if persona == "F":
                continue
            sc = Decimal(str(STUDENT_SPECS[idx - 1][4]))
            for cname in ("assignments", "final"):
                col = gb_cols["IT401"][cname]
                gid = p1id(f"grade:{col.id}:sv{idx}")
                if await db.get(Grade, gid) is None:
                    db.add(Grade(id=gid, column_id=col.id, user_id=students[idx].id, official_score=sc, source_type="MANUAL", graded_by=teacher.id, graded_at=anchor - timedelta(days=2)))

        # 12. UserNotifications for Persona F (SV25..27) & Persona G (SV28..30)
        for idx in (25, 26, 27):
            nid = p1id(f"notif:risk:sv{idx}")
            if await db.get(UserNotification, nid) is None:
                db.add(UserNotification(
                    id=nid, recipient_id=students[idx].id, course_id=it301.id,
                    event_type="ATTENDANCE_AT_RISK",
                    title="Cảnh báo chuyên cần & Bài tập chưa nộp",
                    body="Bạn đã vắng quá 30% số buổi điểm danh và còn bài tập BT2 chưa nộp. Vui lòng liên hệ giảng viên.",
                    target_type="COURSE", target_id=it301.id, target_url=f"/courses/{it301.id}",
                    dedupe_key=f"p1-risk-{it301.id}-{students[idx].id}",
                    occurred_at=anchor - timedelta(hours=6),
                ))
        for idx in (28, 29, 30):
            nid = p1id(f"notif:group:sv{idx}")
            if await db.get(UserNotification, nid) is None:
                db.add(UserNotification(
                    id=nid, recipient_id=students[idx].id, course_id=it401.id,
                    event_type="GROUP_VIVA_COMPLETED",
                    title="Đã hoàn tất đánh giá chéo & Viva Nhóm 3",
                    body="Phiên bảo vệ Viva thành viên cho Đồ án Nhóm IT401 đã được niêm phong minh chứng.",
                    target_type="ASSIGNMENT", target_id=team_assign.id, target_url=f"/courses/{it401.id}/assignments/{team_assign.id}",
                    dedupe_key=f"p1-group-{team_assign.id}-{students[idx].id}",
                    occurred_at=anchor - timedelta(hours=3),
                ))

        # 12b. Missing Edge Scenarios for TV1, TV2, TV3
        # [TV1] Course Announcements across IT301, IT201, IT401
        for c_obj, ann_title, ann_body in [
            (it301, "Thông báo lịch nộp BT2 & Bảo vệ Viva IT301", "Sinh viên hoàn thành BT2, ký Integrity Pledge và tham gia Viva đúng hạn."),
            (it201, "Hướng dẫn thực hành Pandas & Pytest (IT201)", "Sử dụng tập dữ liệu tổng hợp sạch trong Chương 7 và viết đủ 5 unit test."),
            (it401, "Quy trình làm việc nhóm & Peer Review (IT401)", "Các nhóm hoàn tất Milestone 2 và thực hiện đánh giá chéo trước khi bảo vệ Viva."),
        ]:
            ann_id = p1id(f"ann:{c_obj.course_code}:1")
            if await db.get(CourseAnnouncement, ann_id) is None:
                db.add(CourseAnnouncement(
                    id=ann_id, course_id=c_obj.id, author_id=teacher.id,
                    title=ann_title, content=ann_body, is_pinned=True,
                    created_at=anchor - timedelta(days=3), updated_at=anchor - timedelta(days=3),
                ))

        # [TV1] Late submission (is_late=True) for SV019 on IT301 BT2 + sample submissions on IT201 BT1 & IT401 BT1
        bt2_asg = (await db.execute(select(Assignment).where(Assignment.course_id == it301.id, Assignment.title.like("BT2:%")))).scalar_one_or_none()
        if bt2_asg is not None:
            late_pledge_id = p1id(f"pledge:{bt2_asg.id}:sv19")
            if await db.get(IntegrityPledge, late_pledge_id) is None:
                db.add(IntegrityPledge(
                    id=late_pledge_id, assignment_id=bt2_asg.id, user_id=students[19].id,
                    ai_policy_level="YELLOW", self_contribution_pct=80,
                    signed_at=anchor - timedelta(hours=6, minutes=5),
                    ai_disclosure_snapshot={"self_contribution_pct": 80, "tools_used": ["ChatGPT"]},
                    current_hash=hashlib.sha256(f"{late_pledge_id}:sv19".encode()).hexdigest(),
                ))
            late_sub_id = p1id(f"sub:{bt2_asg.id}:sv19")
            if await db.get(AssignmentSubmission, late_sub_id) is None:
                late_submission = AssignmentSubmission(
                    id=late_sub_id, assignment_id=bt2_asg.id, user_id=students[19].id, version=1,
                    project_title="Merge Sort & Quick Sort (Nộp muộn - SV019)",
                    comments="Em nộp sau hạn mềm nhưng trước hạn cuối. Bài gồm hai thuật toán sắp xếp và bộ kiểm thử đi kèm.",
                    ai_disclosure_data={"self_contribution_pct": 80, "tools_used": ["ChatGPT"]},
                    self_contribution_pct=80, is_pledge_signed=True,
                    submitted_at=anchor - timedelta(hours=6), is_late=True, late_penalty_applied=Decimal("0.00"),
                    status="PENDING_VIVA",
                )
                db.add(late_submission)
                await db.flush()
                await seed_submission_artifact(
                    db, late_submission, assets_dir / "synthetic" / "it301-sorting-sv06.zip", "application/zip",
                )

        for slug, stu_list in [("it201-bt1", (1, 6)), ("it401-bt1", (1, 28))]:
            asg_sub_target = assign_objs[slug]
            for s_idx in stu_list:
                pl_id = p1id(f"pledge:{slug}:sv{s_idx}")
                if await db.get(IntegrityPledge, pl_id) is None:
                    db.add(IntegrityPledge(
                        id=pl_id, assignment_id=asg_sub_target.id, user_id=students[s_idx].id,
                        ai_policy_level="YELLOW", self_contribution_pct=90,
                        signed_at=anchor - timedelta(days=2, minutes=5),
                        ai_disclosure_snapshot={"self_contribution_pct": 90, "tools_used": []},
                        current_hash=hashlib.sha256(f"{pl_id}:{s_idx}".encode()).hexdigest(),
                    ))
                sb_id = p1id(f"sub:{slug}:sv{s_idx}")
                if await db.get(AssignmentSubmission, sb_id) is None:
                    filename, content, comments = PRACTICE_SUBMISSIONS[(slug, s_idx)]
                    fixture = assets_dir / "synthetic" / f"{slug}-sv{s_idx:02d}-{filename}"
                    fixture.write_text(content, encoding="utf-8")
                    submission = AssignmentSubmission(
                        id=sb_id, assignment_id=asg_sub_target.id, user_id=students[s_idx].id, version=1,
                        project_title=f"Bài nộp {slug.upper()} ({students[s_idx].user_code})",
                        comments=comments,
                        ai_disclosure_data={"self_contribution_pct": 90, "tools_used": []},
                        self_contribution_pct=90, is_pledge_signed=True,
                        submitted_at=anchor - timedelta(days=2), status="SUBMITTED",
                    )
                    db.add(submission)
                    await db.flush()
                    await seed_submission_artifact(
                        db, submission, fixture, "text/x-python" if filename.endswith(".py") else "text/markdown",
                    )

        # [TV2] Cross-course Checkpoints (IT201, IT401) & Socratic (IT201)
        for c_code, fname, lo_c, qtxt, opts, corr in [
            ("IT201", "py-ch4-lists-loops.pptx", "LO2", "Trong Python, vòng lặp for duyệt qua list có thay đổi được độ dài list an toàn khi đang lặp trực tiếp không?", {"A": "Không nên, dễ bỏ sót phần tử", "B": "Luôn an toàn 100%", "C": "Bắt buộc dùng while", "D": "Chỉ dùng được với tuple"}, "A"),
            ("IT401", "git-ch5-collab.pptx", "LO3", "Lệnh nào tạo và chuyển ngay sang một nhánh Git mới?", {"A": "git branch -d", "B": "git switch -c feat/new", "C": "git merge --abort", "D": "git status"}, "B"),
        ]:
            mat_obj = await db.get(LearningMaterial, p1id(f"mat:{c_code}:{fname}"))
            if mat_obj is not None:
                cp_id = p1id(f"cp:{c_code}:1")
                checkpoint = await db.get(MaterialCheckpoint, cp_id)
                section_index = {"IT201": 8, "IT401": 4}[c_code]
                if checkpoint is None:
                    db.add(MaterialCheckpoint(
                        id=cp_id, material_id=mat_obj.id, lo_id=lo_map[c_code][lo_c].id,
                        section_index=section_index, question_text=qtxt, question_type="MULTIPLE_CHOICE",
                        options=opts, correct_option=corr, bloom_level="UNDERSTAND", is_blocking=False,
                        created_at=anchor - timedelta(days=10),
                    ))
                    await db.flush()
                elif checkpoint.stop_time_seconds == 60 and checkpoint.section_index is None:
                    checkpoint.stop_time_seconds = None
                    checkpoint.section_index = section_index
                learner_index = 15 if c_code == "IT201" else 6
                att_cp_id = p1id(f"cp_att:{c_code}:sv{learner_index}")
                if await db.get(StudentCheckpointAttempt, att_cp_id) is None:
                    db.add(StudentCheckpointAttempt(
                        id=att_cp_id, checkpoint_id=cp_id, user_id=students[learner_index].id,
                        selected_option=corr, is_correct=True, attempt_count=1,
                        passed_at=anchor - timedelta(days=5),
                    ))

        it201_mat_md = await db.get(LearningMaterial, p1id("mat:IT201:py-ch5-conditionals.md"))
        if it201_mat_md is not None:
            soc_ex_id = p1id("soc_ex:IT201:1")
            if await db.get(SocraticExercise, soc_ex_id) is None:
                db.add(SocraticExercise(
                    id=soc_ex_id, material_id=it201_mat_md.id, section_index=1,
                    lo_id=lo_map["IT201"]["LO2"].id, bloom_level="UNDERSTAND",
                    is_required=False, revision=1,
                    question_text="Khi nào nên dùng elif thay vì nhiều câu lệnh if độc lập?",
                    criteria=[
                        {"id": "c1", "label": "Loại trừ lẫn nhau", "description": "Chỉ một nhánh đúng được thực thi"},
                        {"id": "c2", "label": "Tránh kiểm tra thừa", "description": "Không chạy kiểm tra điều kiện sau khi đã khớp nhánh trước"},
                    ],
                    created_by=teacher.id,
                ))
                await db.flush()
            soc_sess_id = p1id("soc_sess:IT201:sv15")
            if await db.get(SocraticSession, soc_sess_id) is None:
                db.add(SocraticSession(
                    id=soc_sess_id, user_id=students[15].id, material_id=it201_mat_md.id,
                    section_index=1, exercise_id=soc_ex_id, exercise_revision=1,
                    source_revision="p1-rev-1", mode="ASSIGNED",
                    prompt_snapshot={"question_text": "Khi nào nên dùng elif thay vì nhiều câu lệnh if độc lập?"},
                    state="CLOSED", confidence_level="VERY_CONFIDENT",
                    created_at=anchor - timedelta(days=4, minutes=10), closed_at=anchor - timedelta(days=4),
                ))
                await db.flush()
                for t_idx in (1, 2, 3):
                    db.add(SocraticTurn(
                        id=p1id(f"soc_turn:IT201:sv15:{t_idx}"), session_id=soc_sess_id,
                        turn_index=t_idx, request_id=p1id(f"soc_req:IT201:sv15:{t_idx}"),
                        student_message=f"Lượt {t_idx}: Dùng elif khi các điều kiện loại trừ lẫn nhau để chỉ thực thi tối đa một nhánh.",
                        submitted_at=anchor - timedelta(days=4, minutes=8 - t_idx),
                        response_text="Chính xác, elif giúp tránh kiểm tra thừa và ngăn chạy nhầm nhiều nhánh.",
                        criterion_observations=[{"criterion_id": "c1", "status": "demonstrated"}],
                        feedback_status="ready",
                        feedback_started_at=anchor - timedelta(days=4, minutes=8 - t_idx),
                        responded_at=anchor - timedelta(days=4, minutes=8 - t_idx),
                    ))

        # [TV3] Flagged Proctoring Submission & Essay Question on IT301 Final Quiz
        it301_fquiz = await db.get(Quiz, p1id("quiz:it301-final"))
        it301_fbank = await db.get(QuestionBank, p1id("qbank:it301-final"))
        it301_ffold = await db.get(QuestionFolder, p1id("qfold:it301-final"))
        if it301_fquiz and it301_fbank and it301_ffold:
            essay_qid = p1id("q:it301-final:essay1")
            if await db.get(Question, essay_qid) is None:
                db.add(Question(
                    id=essay_qid, bank_id=it301_fbank.id, folder_id=it301_ffold.id,
                    question_type=QuestionType.ESSAY.value, difficulty="hard", bloom_level="EVALUATE",
                    question_text="[IT301 Tự luận] So sánh ưu nhược điểm giữa ChainedHashTable và LinearHashTable khi hệ số tải tăng cao.",
                    options=[], explanation="Đáp án mẫu phân tích clustering vs pointer overhead.",
                ))
                await db.flush()
                db.add(QuizQuestion(
                    id=p1id("qq:it301-final:essay1"), quiz_id=it301_fquiz.id, question_id=essay_qid,
                    lo_id=lo_map["IT301"]["LO4"].id, question_order=len(QUIZ_ITEMS["it301-final"]) + 1, question_type=QuestionType.ESSAY.value,
                    question_text_snapshot="[IT301 Tự luận] So sánh ưu nhược điểm giữa ChainedHashTable và LinearHashTable khi hệ số tải tăng cao.",
                    options_snapshot=[], explanation_snapshot="Chấm tay theo rubric tự luận.", default_points=Decimal("2.00"), bloom_level="EVALUATE",
                ))
            sv24_qsub = await db.get(QuizSubmission, p1id("qsub:it301-final:sv24"))
            if sv24_qsub is not None:
                sv24_qsub.is_flagged = True
                sv24_qsub.tab_blur_count = 3
                sv24_qsub.fullscreen_exit_count = 1
                sv24_qsub.strike_count = 2
                sv24_qsub.status = SubmissionStatus.SUBMITTED.value
                sv24_qsub.violation_logs_json = [
                    {"event": "TAB_BLUR", "duration_seconds": 12, "at": (anchor - timedelta(days=8)).isoformat()},
                    {"event": "FULLSCREEN_EXIT", "at": (anchor - timedelta(days=8)).isoformat()},
                ]

        # [TV3] GroupJoinRequest (PENDING) & GroupLeaderNomination (OPEN) in IT401
        gjr_id = p1id("gjr:it401:g1:sv10")
        if await db.get(GroupJoinRequest, gjr_id) is None:
            db.add(GroupJoinRequest(
                id=gjr_id, group_id=p1id("grp:it401:1"), requester_id=students[10].id,
                status="PENDING", requested_at=anchor - timedelta(hours=5),
            ))
        gln_id = p1id("gln:it401:g2:sv7")
        if await db.get(GroupLeaderNomination, gln_id) is None:
            db.add(GroupLeaderNomination(
                id=gln_id, group_id=p1id("grp:it401:2"), candidate_id=students[7].id,
                nominated_by=students[6].id, status="OPEN", created_at=anchor - timedelta(hours=4),
            ))

        await db.commit()

    # 13. Post-commit official pipelines across all 3 courses
    for cid in (it301.id, it201.id, it401.id):
        await run_tutor_index("backfill", cid, embed=False)

    recalc_summary = {}
    heatmap_summary = {}
    async with AsyncSessionLocal() as db:
        t_obj = await db.get(User, teacher.id)
        for c_code, cid in [("IT301", it301.id), ("IT201", it201.id), ("IT401", it401.id)]:
            rec = await GradebookService(db).recalculate(cid, t_obj)
            diag = await DiagnosticAggregationService(db).compute_and_persist(cid, persist=True)
            recalc_summary[c_code] = rec.students_calculated
            heatmap_summary[c_code] = len(diag.get("cells", []))
        await db.commit()

    return {
        "status": "SEEDED_P1_OK",
        "courses": {"IT301": str(it301.id), "IT201": str(it201.id), "IT401": str(it401.id)},
        "recalculated_students": recalc_summary,
        "heatmap_cells": heatmap_summary,
    }


def resolve_default_assets_dir() -> Path:
    candidates = [
        Path(REPO_ROOT).parent / "OLP2026-ADLAS-Docs" / "docx" / "2-de-tai" / "6-data-demo" / "06-resources",
        Path(REPO_ROOT) / "demo-assets",
        Path("/tmp/olp_assets"),
    ]
    for c in candidates:
        if c.exists():
            return c
    return candidates[0]


def main() -> None:
    parser = argparse.ArgumentParser(description="Idempotent Demo Data Seeder for ADLAS (P0 + P1)")
    parser.add_argument("--profile", choices=("p0", "p1"), default="p1")
    parser.add_argument("--assets-dir", type=Path, default=None)
    parser.add_argument("--anchor-utc", type=str, default=None, help="Fixed ISO timestamp for reproducible demos")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    assets_dir = args.assets_dir or resolve_default_assets_dir()
    anchor = (datetime.fromisoformat(args.anchor_utc.replace("Z", "+00:00"))
              if args.anchor_utc else datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0))
    transformed = assets_dir / "transformed"
    required = [
        transformed / "it301" / filename
        for filename in (
            "ods-ch11-sorting.pdf", "ch4-sorting-slides.pptx", "ch4-merge-sort-lab.docx",
            "ch4-sorting-notes.md", "15_Sorting_Algorithms_in_6_Minutes.webm",
        )
    ]
    archives = [("it301-sorting", "it301-sorting-sv06.zip")]
    if args.profile == "p1":
        archives.append(("it401-team-project", "it401-team-project.zip"))
        for course, materials in (
            ("it301", IT301_EXTRA_MATERIALS), ("it201", IT201_MATERIALS), ("it401", IT401_MATERIALS),
        ):
            required.extend(transformed / course / item[1] for item in materials)
    missing = [str(path) for path in required if not path.is_file()]
    missing.extend(
        str(assets_dir / "synthetic" / archive)
        for repo, archive in archives
        if not (assets_dir / "synthetic" / archive).is_file()
        and not (assets_dir / "repositories" / repo / "LICENSE").is_file()
    )
    if missing:
        parser.error("Missing demo assets:\n" + "\n".join(missing))
    if args.dry_run:
        print(json.dumps({
            "status": "dry_run_ok", "profile": args.profile,
            "assets_verified": len(required) + len(archives), "anchor_utc": anchor.isoformat(),
        }, indent=2))
        return
    if args.profile == "p0":
        res = asyncio.run(seed_p0(assets_dir, anchor))
    else:
        async def run_all():
            p0_res = await seed_p0(assets_dir, anchor)
            p1_res = await seed_p1(assets_dir, anchor)
            return {"p0": p0_res, "p1": p1_res}
        res = asyncio.run(run_all())
    print(json.dumps(res, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
