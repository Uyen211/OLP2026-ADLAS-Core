# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Assessment and submission lifecycle service enforcing deadlines, late penalties and versioning."""

import asyncio
from app.core.config import settings
import base64
import hashlib
import json
from datetime import datetime, timedelta, timezone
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
from sqlalchemy import desc, or_, select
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
from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder, UniversalSubmissionDigest
from app.modules.assessment.github_snapshot import GitHubSnapshotError, create_github_snapshot
from app.modules.assessment.models import (
    Assignment, AssignmentMilestone, AssignmentSubmission, GroupMember, Rubric,
    StudentGroup, SubmissionArtifact, SubmissionSummary, VivaMemberSession,
    VivaTranscript,
)
from app.modules.assessment.schemas import (
    AssignmentDetailResponse,
    AssignmentSummaryItem,
    SubmissionCreateRequest,
    SubmissionArtifactFileResponse,
    SubmissionArtifactItem,
    SubmissionArtifactInput,
    SubmissionHistoryEvidenceResponse,
    SubmissionGradeRequest,
    SubmissionGradeResponse,
    SubmissionResponse,
    SubmissionReviewDetailResponse,
    SubmissionReviewSummaryItem,
    VivaAnswerEntrySchema,
    VivaQuestionSchema,
)
from app.modules.course.models import CourseEnrollment
from app.modules.system.models import OutboxEvent, User

logger = logging.getLogger(__name__)
SUBMISSION_STORAGE_ROOT = os.path.join(settings.UPLOAD_DIR, "submissions")


class ArtifactServiceMixin:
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
                    entry_map = {
                        norm: raw
                        for raw in archive.namelist()
                        if (norm := self._safe_archive_path(raw))
                    }
                    actual_name = entry_map.get(safe_name)
                    if not actual_name:
                        raise KeyError(safe_name)
                    info = archive.getinfo(actual_name)
                    if info.file_size > 512 * 1024:
                        return SubmissionArtifactFileResponse(
                            artifact_id=artifact.id,
                            path=safe_name,
                            size_bytes=info.file_size,
                            media_type=mimetypes.guess_type(safe_name)[0] or "application/octet-stream",
                            previewable=False,
                            message="File vượt giới hạn preview 512 KB; hãy tải artifact gốc.",
                        )
                    content = archive.read(info)
            except KeyError as exc:
                raise HTTPException(status_code=404, detail={"code": "E-VIEW-404", "message": "Không tìm thấy file trong snapshot."}) from exc
            except zipfile.BadZipFile as exc:
                raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "Artifact nén không hợp lệ."}) from exc
            shown_path = safe_name
        else:
            if file_path not in (None, "", artifact.original_name):
                raise HTTPException(status_code=400, detail={"code": "E-VIEW-01", "message": "Đường dẫn file không hợp lệ."})
            file_size = os.path.getsize(path)
            if file_size > 512 * 1024:
                return SubmissionArtifactFileResponse(
                    artifact_id=artifact.id,
                    path=shown_path,
                    size_bytes=file_size,
                    media_type=mimetypes.guess_type(shown_path)[0] or "application/octet-stream",
                    previewable=False,
                    message="File vượt giới hạn preview 512 KB; hãy tải artifact gốc.",
                )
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
        decoded = None
        for encoding in ("utf-8-sig", "cp1258", "latin-1"):
            try:
                decoded = content.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        if decoded is None:
            raise HTTPException(status_code=415, detail={"code": "E-VIEW-02", "message": "Encoding file không hỗ trợ xem trước dạng text."})
        text_extensions = {
            ".bat", ".c", ".cc", ".cfg", ".conf", ".cpp", ".cs", ".css", ".csv",
            ".env", ".go", ".h", ".hpp", ".html", ".ini", ".java", ".js", ".jsx",
            ".json", ".log", ".md", ".php", ".ps1", ".py", ".rb", ".rs", ".scss",
            ".sh", ".sql", ".svg", ".toml", ".ts", ".tsx", ".txt", ".vue", ".xml",
            ".yaml", ".yml",
        }
        base_name = os.path.basename(shown_path)
        media_type = media_type if media_type != "application/octet-stream" else "text/plain"
        if os.path.splitext(shown_path)[1].lower() not in text_extensions and base_name not in {"Dockerfile", "Makefile", "README", "LICENSE"}:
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
