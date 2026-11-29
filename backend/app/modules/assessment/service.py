# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Assessment and submission lifecycle service enforcing deadlines, late penalties and versioning."""

import asyncio
import base64
import hashlib
from datetime import datetime, timezone
from decimal import Decimal
import logging
import math
import mimetypes
import os
import posixpath
import shutil
from typing import Dict, List, Optional
import uuid
import zipfile
from urllib.parse import urlparse
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.core.database import AsyncSessionLocal
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.assessment.exceptions import (
    AIDisclosureValidationException,
    AssessmentAccessDeniedException,
    AssessmentNotFoundException,
    AssignmentNotOpenException,
    IntegrityPledgeRequiredException,
    InvalidSubmissionPayloadException,
    MaxAttemptsExceededException,
    PublicGitRepositoryException,
    SubmissionCutoffExceededException,
)
from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder
from app.modules.assessment.github_snapshot import GitHubSnapshotError, create_github_snapshot
from app.modules.assessment.models import Assignment, AssignmentSubmission, Rubric, SubmissionArtifact, VivaTranscript
from app.modules.assessment.schemas import (
    AssignmentDetailResponse,
    AssignmentSummaryItem,
    SubmissionCreateRequest,
    SubmissionArtifactFileResponse,
    SubmissionArtifactItem,
    SubmissionArtifactInput,
    SubmissionGradeRequest,
    SubmissionGradeResponse,
    SubmissionResponse,
    SubmissionReviewDetailResponse,
    SubmissionReviewSummaryItem,
    VivaAnswerEntrySchema,
    VivaQuestionSchema,
)
from app.modules.course.models import CourseEnrollment
from app.modules.system.models import User

logger = logging.getLogger(__name__)
SUBMISSION_STORAGE_ROOT = "/app/uploads/submissions"


class AssessmentSubmissionService:
    """Service handling assignment retrieval, submission cutoff rules and version tracking."""

    def __init__(
        self,
        digest_builder: Optional[UniversalDigestBuilder] = None,
        ai_gateway: Optional[AIGatewayService] = None
    ):
        self.ai_gateway = ai_gateway or AIGatewayService()
        self.digest_builder = digest_builder or UniversalDigestBuilder(ai_gateway=self.ai_gateway)

    async def _instructor_submission_artifacts(self, db: AsyncSession, submission_id: uuid.UUID, current_user: User):
        result = await db.execute(
            select(AssignmentSubmission).where(AssignmentSubmission.id == submission_id)
            .options(selectinload(AssignmentSubmission.assignment), selectinload(AssignmentSubmission.artifacts))
        )
        submission = result.scalar_one_or_none()
        if submission is None or submission.assignment is None:
            raise AssessmentNotFoundException(str(submission_id))
        role = await self._get_user_course_role(
            db=db, course_id=submission.assignment.course_id, user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()
        return submission

    @staticmethod
    def _artifact_path(storage_key: Optional[str]) -> Optional[str]:
        if not storage_key:
            return None
        root = os.path.realpath(SUBMISSION_STORAGE_ROOT)
        full_path = os.path.realpath(storage_key if os.path.isabs(storage_key) else os.path.join(root, storage_key))
        try:
            if os.path.commonpath([root, full_path]) != root:
                return None
        except ValueError:
            return None
        return full_path

    @staticmethod
    def _safe_archive_path(path: str) -> Optional[str]:
        normalized = path.replace("\\", "/").strip()
        if not normalized or normalized.startswith("/") or "\x00" in normalized:
            return None
        normalized = posixpath.normpath(normalized)
        if normalized in {".", ".."} or normalized.startswith("../"):
            return None
        return normalized

    async def list_submission_artifacts(
        self, db: AsyncSession, submission_id: uuid.UUID, current_user: User,
    ) -> List[SubmissionArtifactItem]:
        submission = await self._instructor_submission_artifacts(db, submission_id, current_user)
        items: List[SubmissionArtifactItem] = []
        for artifact in submission.artifacts:
            path = self._artifact_path(artifact.storage_key)
            files: List[Dict[str, object]] = []
            if artifact.artifact_type == "FILE" and path and os.path.isfile(path) and os.path.splitext(artifact.original_name or path)[1].lower() == ".zip":
                try:
                    with zipfile.ZipFile(path) as archive:
                        for info in archive.infolist():
                            safe_name = self._safe_archive_path(info.filename.rstrip("/"))
                            if not safe_name or info.is_dir():
                                continue
                            parts = safe_name.split("/")
                            if any(part in {".git", "node_modules", "dist", "__MACOSX"} for part in parts):
                                continue
                            files.append({"path": safe_name, "size_bytes": info.file_size, "type": "file"})
                            if len(files) >= 1500:
                                break
                except (OSError, zipfile.BadZipFile):
                    files = []
            size_bytes = artifact.byte_size
            if size_bytes is None and path and os.path.isfile(path):
                size_bytes = os.path.getsize(path)
            media_type = artifact.media_type or mimetypes.guess_type(artifact.original_name or "")[0]
            items.append(SubmissionArtifactItem(
                id=artifact.id, artifact_type=artifact.artifact_type,
                original_name=artifact.original_name, media_type=media_type,
                size_bytes=size_bytes, source_url=artifact.source_url,
                sha256_checksum=artifact.sha256_checksum,
                github_commit_sha=artifact.github_commit_sha,
                scan_status=artifact.scan_status,
                paths=files, can_preview=bool(path and os.path.isfile(path)),
            ))
        return items

    async def get_submission_artifact_file(
        self, db: AsyncSession, submission_id: uuid.UUID, artifact_id: uuid.UUID,
        file_path: Optional[str], current_user: User,
    ) -> SubmissionArtifactFileResponse:
        submission = await self._instructor_submission_artifacts(db, submission_id, current_user)
        artifact = next((item for item in submission.artifacts if item.id == artifact_id), None)
        if artifact is None:
            raise AssessmentNotFoundException(str(artifact_id))
        path = self._artifact_path(artifact.storage_key)
        if path is None or not os.path.isfile(path):
            raise HTTPException(status_code=404, detail={"code": "E-VIEW-404", "message": "Tệp bài nộp không còn truy cập được."})
        extension = os.path.splitext(artifact.original_name or path)[1].lower()
        content: bytes
        shown_path = artifact.original_name or os.path.basename(path)
        if extension == ".zip":
            safe_name = self._safe_archive_path(file_path or "")
            if safe_name is None:
                raise HTTPException(status_code=400, detail={"code": "E-VIEW-01", "message": "Đường dẫn file không hợp lệ."})
            if any(part in {".git", "node_modules", "dist", "__MACOSX"} for part in safe_name.split("/")):
                raise HTTPException(status_code=404, detail={"code": "E-VIEW-404", "message": "Không tìm thấy file trong snapshot."})
            try:
                with zipfile.ZipFile(path) as archive:
                    info = archive.getinfo(safe_name)
                    if info.file_size > 512 * 1024:
                        raise HTTPException(status_code=413, detail={"code": "E-VIEW-03", "message": "File vượt giới hạn preview 512 KB; hãy tải artifact gốc."})
                    content = archive.read(info)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail={"code": "E-VIEW-404", "message": "Không tìm thấy file trong snapshot."}) from exc
            except zipfile.BadZipFile as exc:
                raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "Artifact nén không hợp lệ."}) from exc
            shown_path = safe_name
        else:
            if file_path not in (None, "", artifact.original_name):
                raise HTTPException(status_code=400, detail={"code": "E-VIEW-01", "message": "Đường dẫn file không hợp lệ."})
            if os.path.getsize(path) > 512 * 1024:
                raise HTTPException(status_code=413, detail={"code": "E-VIEW-03", "message": "File vượt giới hạn preview 512 KB; hãy tải artifact gốc."})
            with open(path, "rb") as handle:
                content = handle.read(512 * 1024 + 1)
        extension = os.path.splitext(shown_path)[1].lower()
        media_type = mimetypes.guess_type(shown_path)[0] or "application/octet-stream"
        raster_extensions = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".tif", ".tiff"}
        if extension == ".pdf" or extension in raster_extensions:
            return SubmissionArtifactFileResponse(
                artifact_id=artifact.id, path=shown_path,
                content_base64=base64.b64encode(content).decode("ascii"),
                size_bytes=len(content), media_type=media_type,
            )
        if extension == ".docx":
            try:
                from io import BytesIO
                from docx import Document

                document = Document(BytesIO(content))
                paragraphs = [item.text for item in document.paragraphs if item.text.strip()]
                for table in document.tables:
                    paragraphs.extend(" | ".join(cell.text.strip() for cell in row.cells) for row in table.rows)
                decoded = "\n\n".join(paragraphs)
            except Exception as exc:
                raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "Không thể đọc nội dung DOCX này."}) from exc
            return SubmissionArtifactFileResponse(
                artifact_id=artifact.id, path=shown_path, content=decoded,
                size_bytes=len(content), media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        if b"\x00" in content:
            raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "File nhị phân chỉ có thể tải về, không thể xem dạng text."})
        try:
            decoded = content.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "Encoding file không hỗ trợ xem trước dạng text."}) from exc
        text_extensions = {
            ".c", ".cc", ".cpp", ".cs", ".css", ".go", ".h", ".hpp", ".html", ".java",
            ".js", ".jsx", ".json", ".md", ".php", ".py", ".rb", ".rs", ".sh", ".sql",
            ".svg", ".toml", ".ts", ".tsx", ".txt", ".xml", ".yaml", ".yml",
        }
        media_type = media_type if media_type != "application/octet-stream" else "text/plain"
        if os.path.splitext(shown_path)[1].lower() not in text_extensions:
            raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "Chỉ hỗ trợ preview file văn bản."})
        return SubmissionArtifactFileResponse(
            artifact_id=artifact.id, path=shown_path, content=decoded,
            size_bytes=len(content), media_type=media_type,
        )

    async def get_submission_artifact_download(
        self, db: AsyncSession, submission_id: uuid.UUID, artifact_id: uuid.UUID,
        current_user: User,
    ) -> tuple[str, str, str]:
        submission = await self._instructor_submission_artifacts(db, submission_id, current_user)
        artifact = next((item for item in submission.artifacts if item.id == artifact_id), None)
        if artifact is None:
            raise AssessmentNotFoundException(str(artifact_id))
        path = self._artifact_path(artifact.storage_key)
        if path is None or not os.path.isfile(path):
            raise HTTPException(status_code=404, detail={"code": "E-VIEW-404", "message": "Tệp bài nộp không còn truy cập được."})
        return path, artifact.original_name or os.path.basename(path), artifact.media_type or "application/octet-stream"

    async def list_course_assignments(
        self,
        db: AsyncSession,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        system_role: Optional[str] = None,
    ) -> List[AssignmentSummaryItem]:
        """List all assignments in a course with student's submission count and latest status.

        Draft assignments are hidden from non-instructor roles (STUDENT).
        """
        role = await self._get_user_course_role(
            db=db, course_id=course_id, user_id=user_id, system_role=system_role
        )
        stmt = (
            select(Assignment)
            .where(Assignment.course_id == course_id)
            .options(
                selectinload(Assignment.submissions.and_(AssignmentSubmission.user_id == user_id))
                .selectinload(AssignmentSubmission.artifacts),
                selectinload(Assignment.rubric),
            )
            .order_by(Assignment.due_date.asc())
        )
        if role not in {"INSTRUCTOR", "TA"}:
            stmt = stmt.where(Assignment.is_published.is_(True))
        res = await db.execute(stmt)
        assignments = res.scalars().all()
        items: List[AssignmentSummaryItem] = []
        for a in assignments:
            subs = sorted(a.submissions, key=lambda s: s.version, reverse=True)
            items.append(
                AssignmentSummaryItem(
                    id=a.id,
                    course_id=a.course_id,
                    title=a.title,
                    due_date=a.due_date,
                    until_date=a.until_date,
                    late_penalty_percent=float(a.late_penalty_percent),
                    is_viva_required=a.is_viva_required,
                    viva_question_count=a.viva_question_count,
                    ai_policy_level=a.ai_policy_level or "YELLOW",
                    is_published=bool(a.is_published),
                    available_from=a.available_from,
                    max_points=float(a.max_points if a.max_points is not None else 10.0),
                    max_attempts=a.max_attempts,
                    has_rubric=a.rubric is not None,
                    rubric_is_frozen=bool(a.rubric.is_frozen) if a.rubric is not None else False,
                    submission_count=len(subs),
                    latest_status=subs[0].status if subs else None,
                )
            )
        return items

    async def _get_user_course_role(
        self,
        db: AsyncSession,
        course_id: uuid.UUID,
        user_id: uuid.UUID,
        system_role: Optional[str] = None,
    ) -> Optional[str]:
        """Resolve contextual role ('INSTRUCTOR' / 'STUDENT') for the user in a course."""
        if (system_role or "").upper() in {"ADMIN", "SUPER_ADMIN"}:
            return "INSTRUCTOR"
        stmt = select(CourseEnrollment.contextual_role).where(
            CourseEnrollment.course_id == course_id,
            CourseEnrollment.user_id == user_id,
            CourseEnrollment.enrollment_status == "ACTIVE",
        )
        res = await db.execute(stmt)
        return res.scalar_one_or_none()

    async def get_assignment_detail(
        self,
        db: AsyncSession,
        assignment_id: uuid.UUID,
        user_id: uuid.UUID,
        current_user: Optional[User] = None,
    ) -> AssignmentDetailResponse:
        """Fetch assignment specification and student submission history."""
        stmt = (
            select(Assignment)
            .where(Assignment.id == assignment_id)
            .options(
                selectinload(Assignment.submissions.and_(AssignmentSubmission.user_id == user_id))
                .selectinload(AssignmentSubmission.artifacts),
                selectinload(Assignment.rubric),
            )
        )
        res = await db.execute(stmt)
        assignment = res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))

        my_role = await self._get_user_course_role(
            db=db,
            course_id=assignment.course_id,
            user_id=user_id,
            system_role=current_user.system_role if current_user else None,
        )
        if my_role is None:
            from app.modules.assessment.exceptions import AssessmentAccessDeniedException
            raise AssessmentAccessDeniedException("Ban khong thuoc lop hoc phan nay.")
        # Draft assignments are invisible to students.
        if my_role == "STUDENT" and assignment.is_published is False:
            raise AssessmentNotFoundException(str(assignment_id))
        rubric = assignment.rubric

        submissions = sorted(assignment.submissions, key=lambda s: s.version, reverse=True)
        return AssignmentDetailResponse(
            id=assignment.id,
            course_id=assignment.course_id,
            title=assignment.title,
            instructions=assignment.instructions,
            attachment_url=assignment.attachment_url,
            submission_type=assignment.submission_type,
            allowed_extensions=assignment.allowed_extensions,
            max_file_size_mb=assignment.max_file_size_mb,
            due_date=assignment.due_date,
            until_date=assignment.until_date,
            late_penalty_percent=float(assignment.late_penalty_percent),
            is_viva_required=assignment.is_viva_required,
            viva_question_count=assignment.viva_question_count,
            ai_policy_level=assignment.ai_policy_level or "YELLOW",
            my_role=my_role,
            is_published=bool(assignment.is_published),
            available_from=assignment.available_from,
            max_points=float(assignment.max_points if assignment.max_points is not None else 10.0),
            is_group_assignment=bool(assignment.is_group_assignment),
            is_transfer_task=bool(assignment.is_transfer_task),
            max_attempts=assignment.max_attempts,
            has_rubric=rubric is not None,
            rubric_is_frozen=bool(rubric.is_frozen) if rubric is not None else False,
            submissions=[SubmissionResponse.model_validate(s) for s in submissions]
        )

    async def list_assignment_submissions(
        self,
        db: AsyncSession,
        assignment_id: uuid.UUID,
        current_user: User,
    ) -> List[SubmissionReviewSummaryItem]:
        """List all student submissions for an assignment (Instructor / Admin only)."""
        a_res = await db.execute(select(Assignment).where(Assignment.id == assignment_id))
        assignment = a_res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))

        role = await self._get_user_course_role(
            db=db,
            course_id=assignment.course_id,
            user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()

        stmt = (
            select(AssignmentSubmission)
            .where(AssignmentSubmission.assignment_id == assignment_id)
            .options(
                selectinload(AssignmentSubmission.user),
                selectinload(AssignmentSubmission.viva_transcript),
            )
            .order_by(AssignmentSubmission.submitted_at.desc())
        )
        res = await db.execute(stmt)
        subs = res.scalars().all()

        items: List[SubmissionReviewSummaryItem] = []
        for sub in subs:
            transcript = sub.viva_transcript
            qa_data = (transcript.questions_answers or {}) if transcript else {}
            digest_text = str(qa_data.get("ai_digest_summary") or "").strip()
            student = sub.user
            grade_info = (sub.ai_disclosure_data or {}).get("_teacher_grade") or {}
            items.append(
                SubmissionReviewSummaryItem(
                    id=sub.id,
                    assignment_id=sub.assignment_id,
                    user_id=sub.user_id,
                    student_name=student.full_name if student else "Sinh viên",
                    student_email=student.email if student else "",
                    version=sub.version,
                    project_title=sub.project_title,
                    file_url=sub.file_url,
                    git_repo_url=sub.git_repo_url,
                    self_contribution_pct=sub.self_contribution_pct,
                    submitted_at=sub.submitted_at,
                    is_late=sub.is_late,
                    late_penalty_applied=float(sub.late_penalty_applied),
                    status=sub.status,
                    is_viva_required=bool(sub.assignment.is_viva_required),
                    viva_status=transcript.status if transcript else None,
                    has_ai_digest=bool(digest_text),
                    violation_count=len(transcript.violation_logs or []) if transcript else 0,
                    teacher_score=grade_info.get("score"),
                    teacher_feedback=grade_info.get("feedback"),
                    graded_at=grade_info.get("graded_at"),
                )
            )
        return items

    async def get_submission_review(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        current_user: User,
    ) -> SubmissionReviewDetailResponse:
        """Retrieve complete AI digest summary, Viva Q&A, and integrity logs for instructor review."""
        stmt = (
            select(AssignmentSubmission)
            .where(AssignmentSubmission.id == submission_id)
            .options(
                selectinload(AssignmentSubmission.assignment),
                selectinload(AssignmentSubmission.user),
                selectinload(AssignmentSubmission.viva_transcript),
            )
        )
        res = await db.execute(stmt)
        sub = res.scalar_one_or_none()
        if not sub or not sub.assignment:
            raise AssessmentNotFoundException(str(submission_id))

        role = await self._get_user_course_role(
            db=db,
            course_id=sub.assignment.course_id,
            user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()

        transcript = sub.viva_transcript
        qa_data = dict(transcript.questions_answers or {}) if transcript else {}
        raw_questions = qa_data.get("questions", []) or []
        questions = [VivaQuestionSchema(**q) for q in raw_questions if isinstance(q, dict)]

        raw_answers = qa_data.get("answers", {}) or {}
        answers: dict[str, VivaAnswerEntrySchema] = {}
        for q_id, ans_val in raw_answers.items():
            if isinstance(ans_val, dict):
                answers[str(q_id)] = VivaAnswerEntrySchema(**ans_val)

        student = sub.user
        return SubmissionReviewDetailResponse(
            submission_id=sub.id,
            assignment_id=sub.assignment_id,
            assignment_title=sub.assignment.title,
            max_points=float(sub.assignment.max_points or 10),
            course_id=sub.assignment.course_id,
            student_id=sub.user_id,
            student_name=student.full_name if student else "Sinh viên",
            student_email=student.email if student else "",
            version=sub.version,
            project_title=sub.project_title,
            file_url=sub.file_url,
            git_repo_url=sub.git_repo_url,
            comments=sub.comments,
            ai_disclosure_data=sub.ai_disclosure_data or {},
            self_contribution_pct=sub.self_contribution_pct,
            is_pledge_signed=sub.is_pledge_signed,
            submitted_at=sub.submitted_at,
            is_late=sub.is_late,
            late_penalty_applied=float(sub.late_penalty_applied),
            status=sub.status,
            is_viva_required=bool(sub.assignment.is_viva_required),
            viva_status=transcript.status if transcript else None,
            viva_started_at=transcript.started_at if transcript else None,
            viva_completed_at=transcript.completed_at if transcript else None,
            ai_digest_summary=qa_data.get("ai_digest_summary"),
            digest_type=qa_data.get("digest_type"),
            digest_metadata=qa_data.get("digest_metadata") or {},
            summarizer_mode=qa_data.get("summarizer_mode"),
            generation_source=qa_data.get("generation_source"),
            total_questions=int(qa_data.get("total_questions", len(questions))),
            questions=questions,
            answers=answers,
            violation_logs=list(transcript.violation_logs or []) if transcript else [],
            teacher_score=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("score"),
            teacher_feedback=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("feedback"),
            rubric_scores=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("rubric_scores") or {},
            graded_at=((sub.ai_disclosure_data or {}).get("_teacher_grade") or {}).get("graded_at"),
        )

    async def grade_submission(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        payload: SubmissionGradeRequest,
        current_user: User,
    ) -> SubmissionGradeResponse:
        """Allow instructor to grade a student's assignment submission and store feedback/rubric scores."""
        stmt = (
            select(AssignmentSubmission)
            .where(AssignmentSubmission.id == submission_id)
            .options(selectinload(AssignmentSubmission.assignment))
            .with_for_update()
        )
        res = await db.execute(stmt)
        sub = res.scalar_one_or_none()
        if not sub or not sub.assignment:
            raise AssessmentNotFoundException(str(submission_id))

        role = await self._get_user_course_role(
            db=db,
            course_id=sub.assignment.course_id,
            user_id=current_user.id,
            system_role=current_user.system_role,
        )
        if role != "INSTRUCTOR":
            raise AssessmentAccessDeniedException()

        previous_grade = ((sub.ai_disclosure_data or {}).get("_teacher_grade") or {})
        if "expected_graded_at" in payload.model_fields_set:
            actual_version = previous_grade.get("graded_at")
            if actual_version != payload.expected_graded_at:
                raise HTTPException(
                    status_code=409,
                    detail={"code": "E-GRADE-CONFLICT", "message": "Điểm đã được thay đổi ở phiên khác. Tải lại dữ liệu trước khi lưu."},
                )

        if payload.score > float(sub.assignment.max_points or 10):
            raise InvalidSubmissionPayloadException("Grade exceeds the assignment maximum score.")
        grade_after_penalty = max(0.0, float(payload.score) - float(sub.late_penalty_applied or 0))
        graded_at = datetime.now(timezone.utc).isoformat()
        disclosure = dict(sub.ai_disclosure_data or {})
        disclosure["_teacher_grade"] = {
            "score": grade_after_penalty,
            "feedback": (payload.feedback or "").strip() or None,
            "rubric_scores": dict(payload.rubric_scores or {}),
            "graded_by": str(current_user.id),
            "graded_at": graded_at,
        }
        sub.ai_disclosure_data = disclosure
        sub.status = "GRADED"
        # Keep the canonical Gradebook row aligned with the Assessment review form.
        from app.modules.gradebook.public_api import GradebookPublicService
        await GradebookPublicService(db).sync_assignment_grade(
            course_id=sub.assignment.course_id,
            assignment_id=sub.assignment_id,
            user_id=sub.user_id,
            score=Decimal(str(grade_after_penalty)),
            rubric_scores={str(k): float(v) for k, v in (payload.rubric_scores or {}).items()},
            actor_id=current_user.id,
            submission_id=sub.id,
            late_penalty_applied=Decimal(str(sub.late_penalty_applied or 0)),
        )
        await db.commit()
        await db.refresh(sub)

        return SubmissionGradeResponse(
            submission_id=sub.id,
            status=sub.status,
            score=grade_after_penalty,
            feedback=(payload.feedback or "").strip() or None,
            rubric_scores=dict(payload.rubric_scores or {}),
            graded_at=graded_at,
        )

    async def create_submission(
        self,
        db: AsyncSession,
        assignment_id: uuid.UUID,
        user_id: uuid.UUID,
        payload: SubmissionCreateRequest,
        background_tasks: Optional[BackgroundTasks] = None
    ) -> SubmissionResponse:
        """Process student submission (v1, v2...) with integrity pledge and AI disclosure."""
        # 1. Fetch assignment
        stmt = (
            select(Assignment)
            .where(Assignment.id == assignment_id)
            .options(selectinload(Assignment.course))
            .with_for_update()
        )
        res = await db.execute(stmt)
        assignment = res.scalar_one_or_none()
        if not assignment:
            raise AssessmentNotFoundException(str(assignment_id))

        my_role = await self._get_user_course_role(db=db, course_id=assignment.course_id, user_id=user_id)
        if my_role is None:
            from app.modules.assessment.exceptions import AssessmentAccessDeniedException
            raise AssessmentAccessDeniedException("Ban khong thuoc lop hoc phan nay.")
        if not assignment.is_published and my_role == "STUDENT":
            raise AssessmentNotFoundException(str(assignment_id))

        now = datetime.now(timezone.utc)

        # 1b. Check availability window (E-ASN-02)
        if assignment.available_from and now < assignment.available_from:
            raise AssignmentNotOpenException()

        # 2. Check Cutoff (BR-11 / E-8)
        if assignment.until_date and now > assignment.until_date:
            raise SubmissionCutoffExceededException()

        # 3. Calculate late penalty if submitted past Due Date
        is_late = False
        late_penalty_applied = 0.0
        if now > assignment.due_date:
            is_late = True
            delta_seconds = (now - assignment.due_date).total_seconds()
            days_late = math.ceil(delta_seconds / 86400.0)
            penalty_rate = float(assignment.late_penalty_percent)
            max_points = float(assignment.max_points or 10)
            late_penalty_applied = min(max_points, days_late * (penalty_rate / 100.0) * max_points)

        # 4. Validate payload completeness and persisted academic integrity pledge (BR-PLG-02 / E-PLG-01)
        if not payload.is_pledge_signed:
            raise IntegrityPledgeRequiredException()
        from app.modules.assessment.repository import AssessmentRepository
        has_db_pledge = await AssessmentRepository(db).has_pledge(assignment_id, user_id)
        if not has_db_pledge:
            raise IntegrityPledgeRequiredException()

        artifact_inputs = list(payload.artifacts)
        if not artifact_inputs:
            if payload.file_url:
                artifact_inputs.append(SubmissionArtifactInput(
                    artifact_type="FILE", url=payload.file_url, file_name=payload.file_name
                ))
            if payload.git_repo_url:
                artifact_inputs.append(SubmissionArtifactInput(
                    artifact_type="LINK", url=payload.git_repo_url
                ))
        if not artifact_inputs:
            raise InvalidSubmissionPayloadException("Submission must contain at least one file or link.")

        sub_type = (assignment.submission_type or "HYBRID").upper()
        has_file = any(item.artifact_type == "FILE" for item in artifact_inputs)
        has_link = any(item.artifact_type == "LINK" for item in artifact_inputs)
        if sub_type == "FILE_UPLOAD" and not has_file:
            raise InvalidSubmissionPayloadException("This assignment requires a file upload.")
        if sub_type == "GIT_REPOSITORY" and not has_link:
            raise InvalidSubmissionPayloadException("This assignment requires a Git repository URL.")

        allowed = [e.strip().lower() for e in (assignment.allowed_extensions or "").split(",") if e.strip()]
        local_files: list[tuple[SubmissionArtifactInput, str, Optional[int], Optional[str]]] = []
        total_file_bytes = 0
        for item in artifact_inputs:
            parsed = urlparse(item.url)
            if item.artifact_type == "LINK":
                if parsed.scheme != "https" or not parsed.hostname:
                    raise InvalidSubmissionPayloadException("External links must use HTTPS.")
                continue
            filename = item.file_name or os.path.basename(parsed.path or item.url)
            extension = os.path.splitext(filename)[1].lower()
            if allowed and "*" not in allowed and extension and extension not in allowed:
                raise InvalidSubmissionPayloadException(
                    f"Unsupported upload file format: {extension}. Allowed: {assignment.allowed_extensions}"
                )
            size: Optional[int] = None
            checksum: Optional[str] = None
            if os.path.isabs(item.url) and os.path.isfile(item.url):
                upload_root = os.path.realpath(os.path.join(SUBMISSION_STORAGE_ROOT, str(user_id)))
                real_file = os.path.realpath(item.url)
                if os.path.commonpath([upload_root, real_file]) != upload_root:
                    raise InvalidSubmissionPayloadException("Tệp tải lên không thuộc phiên tải của sinh viên này.")
                size = os.path.getsize(real_file)
                digest = hashlib.sha256()
                with open(real_file, "rb") as uploaded:
                    for chunk in iter(lambda: uploaded.read(1024 * 1024), b""):
                        digest.update(chunk)
                checksum = digest.hexdigest()
            if size is not None:
                total_file_bytes += size
            local_files.append((item, filename, size, checksum))

        max_total_bytes = int(assignment.max_file_size_mb or 25) * 1024 * 1024
        if total_file_bytes > max_total_bytes:
            raise InvalidSubmissionPayloadException(
                f"Tổng dung lượng tệp vượt quá giới hạn {assignment.max_file_size_mb} MB."
            )

        # Snapshot every GitHub link by commit; other HTTPS links remain typed LINK artifacts.
        artifact_records: list[SubmissionArtifact] = []
        first_file_path: Optional[str] = None
        git_repo_url = payload.git_repo_url
        git_commit_sha: Optional[str] = None
        for item, filename, size, checksum in local_files:
            parsed = urlparse(item.url)
            if item.artifact_type == "LINK":
                is_github = parsed.hostname == "github.com"
                if is_github:
                    destination = os.path.join(
                        SUBMISSION_STORAGE_ROOT, str(user_id), str(assignment_id),
                        f"snapshot-{uuid.uuid4().hex}.zip",
                    )
                    try:
                        snapshot = await create_github_snapshot(item.url, destination)
                    except GitHubSnapshotError as exc:
                        raise PublicGitRepositoryException(item.url) from exc
                    git_repo_url = snapshot.repo_url
                    git_commit_sha = snapshot.commit_sha
                    first_file_path = first_file_path or snapshot.file_path
                    artifact_records.append(SubmissionArtifact(
                        id=uuid.uuid4(),
                        artifact_type="GIT_SNAPSHOT",
                        storage_key=os.path.relpath(snapshot.file_path, SUBMISSION_STORAGE_ROOT).replace(os.sep, "/"),
                        original_name=f"{snapshot.commit_sha[:12]}.zip", source_url=snapshot.repo_url,
                        media_type="application/zip", byte_size=snapshot.byte_size,
                        sha256_checksum=snapshot.sha256_checksum, github_commit_sha=snapshot.commit_sha,
                        scan_status="PENDING",
                    ))
                else:
                    artifact_records.append(SubmissionArtifact(
                        id=uuid.uuid4(),
                        artifact_type="LINK", source_url=item.url,
                        original_name=item.file_name, scan_status="NOT_APPLICABLE",
                    ))
                continue
            local_path = item.url if os.path.isabs(item.url) else None
            if local_path and os.path.isfile(local_path):
                first_file_path = first_file_path or local_path
            artifact_records.append(SubmissionArtifact(
                id=uuid.uuid4(),
                artifact_type="FILE",
                storage_key=os.path.relpath(local_path, SUBMISSION_STORAGE_ROOT).replace(os.sep, "/") if local_path else item.url,
                original_name=filename, source_url=None if local_path else item.url,
                byte_size=size, sha256_checksum=checksum, scan_status="PENDING",
            ))

        # 6. Validate AI disclosure length (E-1)
        if not payload.ai_disclosure or len(payload.ai_disclosure.usage_description.strip()) < 20:
            raise AIDisclosureValidationException()

        # 7. Determine version number (v1, v2...)
        ver_stmt = (
            select(AssignmentSubmission.version)
            .where(
                AssignmentSubmission.assignment_id == assignment_id,
                AssignmentSubmission.user_id == user_id
            )
            .order_by(desc(AssignmentSubmission.version))
            .limit(1)
        )
        ver_res = await db.execute(ver_stmt)
        latest_ver = ver_res.scalar_one_or_none()
        # 7b. Enforce maximum attempts (E-ASN-03)
        if assignment.max_attempts and (latest_ver or 0) >= assignment.max_attempts:
            raise MaxAttemptsExceededException(assignment.max_attempts)
        new_version = (latest_ver or 0) + 1

        # 8. Freeze Rubric if first submission in the course task
        rubric_stmt = select(Rubric).where(Rubric.assignment_id == assignment_id)
        rubric_res = await db.execute(rubric_stmt)
        rubric = rubric_res.scalar_one_or_none()
        if rubric and not rubric.is_frozen:
            rubric.is_frozen = True

        # 9. Create submission entity
        submission = AssignmentSubmission(
            id=uuid.uuid4(),
            assignment_id=assignment_id,
            user_id=user_id,
            version=new_version,
            project_title=payload.project_title,
            file_url=first_file_path or payload.file_url,
            git_repo_url=git_repo_url,
            github_commit_sha=git_commit_sha,
            rubric_version=rubric.version if rubric else None,
            comments=payload.comments,
            ai_disclosure_data=payload.ai_disclosure.model_dump(),
            self_contribution_pct=payload.ai_disclosure.self_contribution_pct,
            is_pledge_signed=payload.is_pledge_signed,
            submitted_at=now,
            is_late=is_late,
            late_penalty_applied=late_penalty_applied,
            status="PENDING_VIVA" if assignment.is_viva_required else "SUBMITTED"
        )
        for artifact in artifact_records:
            artifact.submission_id = submission.id
            submission.artifacts.append(artifact)
        db.add(submission)
        await db.flush()

        # 10. Prepare Viva Sandbox defense questions if required
        if assignment.is_viva_required:
            if background_tasks is not None:
                viva_transcript = VivaTranscript(
                    id=uuid.uuid4(),
                    submission_id=submission.id,
                    questions_answers={
                        "total_questions": assignment.viva_question_count,
                        "current_index": 1,
                        "questions": [],
                        "answers": {},
                    },
                    violation_logs=[],
                    started_at=datetime.now(timezone.utc),
                    status="PREPARING",
                )
                db.add(viva_transcript)
                await db.commit()
                await db.refresh(submission, attribute_names=["artifacts"])
                course_name = assignment.course.name if assignment.course else ""
                background_tasks.add_task(
                    self._prepare_viva_questions_bg,
                    transcript_id=viva_transcript.id,
                    assignment_title=assignment.title,
                    assignment_instructions=assignment.instructions,
                    question_count=assignment.viva_question_count,
                    course_name=course_name,
                    project_title=submission.project_title or "",
                    file_url=first_file_path or payload.file_url,
                    git_repo_url=None,
                    file_name=payload.file_name,
                    ai_disclosure=payload.ai_disclosure.model_dump(),
                )
                return SubmissionResponse.model_validate(submission)
            else:
                await self._initialize_viva_transcript(
                    db=db,
                    assignment=assignment,
                    submission=submission,
                    payload=payload
                )

        await db.commit()
        await db.refresh(submission, attribute_names=["artifacts"])
        return SubmissionResponse.model_validate(submission)

    @staticmethod
    async def _verify_public_git_repo(repo_url: str) -> bool:
        """Check whether a public HTTP/HTTPS Git repository is reachable."""
        if not shutil.which("git"):
            return True
        try:
            proc = await asyncio.create_subprocess_exec(
                "git", "ls-remote", "--exit-code", repo_url,
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
                env={**os.environ, "GIT_TERMINAL_PROMPT": "0"},
            )
            await asyncio.wait_for(proc.wait(), timeout=8.0)
            return proc.returncode == 0
        except Exception as exc:
            logger.warning("Git repository reachability check failed for %s: %s", repo_url, exc)
            return False

    async def _prepare_viva_questions_bg(
        self,
        transcript_id: uuid.UUID,
        assignment_title: str,
        assignment_instructions: str,
        question_count: int,
        course_name: str,
        project_title: str,
        file_url: Optional[str],
        git_repo_url: Optional[str],
        file_name: Optional[str],
        ai_disclosure: dict,
    ) -> None:
        """Background worker building submission digest and generating Viva questions."""
        try:
            digest = await self.digest_builder.build_digest(
                file_path=file_url,
                git_repo_url=git_repo_url,
                file_name=file_name,
                project_title=project_title,
                assignment_title=assignment_title,
            )
            questions = await self.ai_gateway.generate_viva_questions(
                assignment_title=assignment_title,
                assignment_instructions=assignment_instructions,
                digest_type=digest.digest_type,
                digest_content=digest.content,
                ai_disclosure=ai_disclosure,
                question_count=question_count,
                course_name=course_name,
                project_title=project_title,
            )
            ai_digest_summary = digest.content
            digest_type = digest.digest_type
            digest_metadata = digest.metadata
            summarizer_mode = digest.metadata.get("summarizer_mode", "unknown")
            generation_source = self.ai_gateway.last_generation_source
        except Exception as exc:
            logger.error("Background Viva preparation failed (%s), using deterministic fallback", exc)
            ai_digest_summary = ""
            digest_type = "DOCUMENT"
            digest_metadata = {"error": str(exc)}
            summarizer_mode = "error_fallback"
            generation_source = "deterministic_fallback"
            questions = self.ai_gateway._generate_deterministic_questions(
                course_name=course_name,
                assignment_title=assignment_title,
                project_title=project_title,
                digest_type="DOCUMENT",
                digest_content="",
                ai_disclosure=ai_disclosure,
                question_count=question_count,
            )

        async with AsyncSessionLocal() as bg_db:
            res = await bg_db.execute(select(VivaTranscript).where(VivaTranscript.id == transcript_id))
            transcript = res.scalar_one_or_none()
            if transcript:
                transcript.questions_answers = {
                    "total_questions": question_count,
                    "current_index": 1,
                    "questions": questions,
                    "answers": {},
                    "ai_digest_summary": ai_digest_summary,
                    "digest_type": digest_type,
                    "digest_metadata": digest_metadata,
                    "summarizer_mode": summarizer_mode,
                    "generation_source": generation_source,
                }
                transcript.status = "READY"
                await bg_db.commit()

    async def _initialize_viva_transcript(
        self,
        db: AsyncSession,
        assignment: Assignment,
        submission: AssignmentSubmission,
        payload: SubmissionCreateRequest
    ) -> None:
        """Construct universal digest and generate N adaptive Viva defense questions."""
        digest = await self.digest_builder.build_digest(
            file_path=payload.file_url,
            git_repo_url=payload.git_repo_url,
            file_name=payload.file_name,
            project_title=submission.project_title or "",
            assignment_title=assignment.title,
        )

        course_name = assignment.course.name if assignment.course else ""

        questions = await self.ai_gateway.generate_viva_questions(
            assignment_title=assignment.title,
            assignment_instructions=assignment.instructions,
            digest_type=digest.digest_type,
            digest_content=digest.content,
            ai_disclosure=payload.ai_disclosure.model_dump(),
            question_count=assignment.viva_question_count,
            course_name=course_name,
            project_title=submission.project_title or "",
        )

        qa_payload = {
            "total_questions": assignment.viva_question_count,
            "current_index": 1,
            "questions": questions,
            "answers": {},
            "ai_digest_summary": digest.content,
            "digest_type": digest.digest_type,
            "digest_metadata": digest.metadata,
            "summarizer_mode": digest.metadata.get("summarizer_mode", "unknown"),
            "generation_source": self.ai_gateway.last_generation_source,
        }

        viva_transcript = VivaTranscript(
            id=uuid.uuid4(),
            submission_id=submission.id,
            questions_answers=qa_payload,
            violation_logs=[],
            started_at=datetime.now(timezone.utc),
            status="READY"
        )
        db.add(viva_transcript)
