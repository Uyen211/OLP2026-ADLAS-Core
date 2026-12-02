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

"""LearningMaterialService handling uploads, streaming, structured content, and completion."""

import asyncio
import os
from typing import Optional
import uuid
from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.learning.enums import MaterialType
from app.modules.learning.exceptions import (
    InvalidMaterialFormatException,
    LearningMaterialNotFoundException,
    LearningModuleNotFoundException,
    MaterialQuotaExceededException,
    ModuleLockedException,
    UncompletedCheckpointsException,
)
from app.modules.learning.repository import LearningRepository
from app.modules.learning.schemas import MaterialUploadResponse
from app.modules.learning.services.material_crud_service import LearningMaterialCrudMixin
from app.modules.learning.services.material_extractors import MaterialExtractorMixin
from app.modules.learning.services.module_service import LearningModuleService
from app.modules.system.storage_service import StorageAdminService


class LearningMaterialService(LearningMaterialCrudMixin, MaterialExtractorMixin):
    """Manages digital learning resources, file storage, and completion inside modules."""

    def __init__(self, db: AsyncSession, repo: Optional[LearningRepository] = None):
        self.db = db
        self.repo = repo or LearningRepository(db)
        self.course_service = CoursePublicService(db)

    @staticmethod
    def detect_material_type(filename: str) -> MaterialType:
        ext = os.path.splitext(filename)[1].lower()
        if ext in {".pdf"}:
            return MaterialType.PDF
        if ext in {".ppt", ".pptx"}:
            return MaterialType.SLIDE
        if ext in {".mp4", ".webm", ".mov", ".mkv"}:
            return MaterialType.VIDEO
        if ext in {".docx", ".doc", ".txt", ".md"}:
            return MaterialType.DOCUMENT
        raise InvalidMaterialFormatException(
            f"Định dạng tệp '{ext}' không được hỗ trợ. Vui lòng tải lên PDF, PPT/PPTX, MP4/WEBM, DOCX, TXT hoặc Markdown."
        )

    async def upload_material_file(
        self,
        course_id: uuid.UUID,
        module_id: uuid.UUID,
        file: UploadFile,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> MaterialUploadResponse:
        await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=is_admin,
        )
        mod = await self.repo.get_module(module_id)
        if not mod or mod.course_id != course_id:
            raise LearningModuleNotFoundException()

        filename = os.path.basename(file.filename or "material")
        mat_type = self.detect_material_type(filename)
        quotas = await StorageAdminService(self.db).get_global_quotas()
        if mat_type == MaterialType.VIDEO:
            max_bytes = quotas.max_video_mb * 1024 * 1024
            quota_label = f"{quotas.max_video_mb}MB"
        else:
            max_bytes = quotas.max_slide_mb * 1024 * 1024
            quota_label = f"{quotas.max_slide_mb}MB"

        upload_dir = os.path.join(self._resolve_base_upload_dir(), "materials")
        os.makedirs(upload_dir, exist_ok=True)
        safe_filename = f"{uuid.uuid4()}-{filename}"
        local_path = os.path.join(upload_dir, safe_filename)
        relative_path = f"materials/{safe_filename}"

        total_written = 0
        try:
            with open(local_path, "wb") as buffer:
                while chunk := await file.read(1024 * 1024):
                    total_written += len(chunk)
                    if total_written > max_bytes:
                        buffer.close()
                        if os.path.exists(local_path):
                            os.remove(local_path)
                        raise MaterialQuotaExceededException(
                            f"Tệp học liệu '{filename}' ({round(total_written / (1024 * 1024), 2)}MB) vượt quá hạn ngạch tối đa {quota_label} (Quy tắc BR-STORAGE-02)."
                        )
                    buffer.write(chunk)
        except Exception:
            if os.path.exists(local_path):
                try:
                    os.remove(local_path)
                except OSError:
                    pass
            raise

        return MaterialUploadResponse(
            file_url=relative_path,
            file_name=filename,
            size_bytes=total_written,
            material_type=mat_type,
        )

    async def get_material_file_path(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
        mark_completed: bool = True,
    ) -> str:
        role = await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        mat = await self.repo.get_material(material_id)
        if not mat or not mat.file_url:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()

        is_student = role == ContextualRole.STUDENT and not is_admin
        if is_student:
            if not mat.is_published or not mod.is_published:
                raise LearningMaterialNotFoundException()
            mod_map = {mod.id: mod.title}
            if mod.prerequisite_module_id:
                prereq_obj = await self.repo.get_module(mod.prerequisite_module_id, include_materials=False)
                if prereq_obj:
                    mod_map[prereq_obj.id] = prereq_obj.title
            is_locked, lock_reason = await LearningModuleService(self.db, self.repo)._resolve_student_lock(
                mod, user_id, mod_map
            )
            if is_locked:
                raise ModuleLockedException(lock_reason or "Bài học đang tạm khóa.")

        resolved_path = self._resolve_local_path(mat.file_url)
        if not resolved_path or not os.path.exists(resolved_path):
            raise LearningMaterialNotFoundException("Tệp học liệu vật lý không tồn tại trên máy chủ lưu trữ.")

        if is_student and mark_completed:
            await self.repo.mark_material_completed(user_id, material_id)
        return resolved_path

    async def get_socratic_source(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        section_index: int,
    ) -> tuple[str, str]:
        file_path = await self.get_material_file_path(course_id, material_id, user_id, mark_completed=False)
        if section_index < 1:
            raise LearningMaterialNotFoundException("Không tìm thấy trang hoặc đề mục của học liệu.")
        return await asyncio.to_thread(self._read_socratic_source, file_path, section_index)

    async def get_material_structured_content(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> dict:
        file_path = await self.get_material_file_path(
            course_id=course_id,
            material_id=material_id,
            user_id=user_id,
            is_admin=is_admin,
            mark_completed=False,
        )
        ext = os.path.splitext(file_path)[1].lower()
        if ext == ".pdf":
            items, kind = self._extract_pdf_pages(file_path, course_id, material_id), "PDF_PAGES"
        elif ext in (".pptx", ".ppt"):
            items, kind = self._extract_pptx_slides(file_path), "SLIDE_DECK"
        elif ext in (".docx", ".doc"):
            items, kind = self._extract_docx_sections(file_path), "DOC_SECTIONS"
        elif ext in (".md", ".txt"):
            items, kind = self._extract_markdown_sections(file_path), "DOC_SECTIONS"
        else:
            items, kind = [], "UNSUPPORTED"
        return {"material_id": material_id, "content_kind": kind, "total_items": len(items), "items": items}

    async def get_pdf_page_image_path(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        page_index: int,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> str:
        file_path = await self.get_material_file_path(
            course_id=course_id,
            material_id=material_id,
            user_id=user_id,
            is_admin=is_admin,
            mark_completed=False,
        )
        if os.path.splitext(file_path)[1].lower() != ".pdf":
            raise LearningMaterialNotFoundException("Học liệu không phải định dạng PDF.")

        cache_dir = self._pdf_cache_dir(material_id)
        img_path = os.path.join(cache_dir, f"page_{page_index}.png")
        if not os.path.exists(img_path):
            self._extract_pdf_pages(file_path, course_id, material_id)
        if not os.path.exists(img_path):
            raise LearningMaterialNotFoundException(f"Không tìm thấy trang {page_index}.")
        return img_path

    async def complete_material(
        self,
        course_id: uuid.UUID,
        material_id: uuid.UUID,
        user_id: uuid.UUID,
        is_admin: bool = False,
    ) -> None:
        role = await self.course_service.assert_course_role(
            course_id=course_id,
            user_id=user_id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.STUDENT],
            is_admin=is_admin,
        )
        mat = await self.repo.get_material(material_id)
        if not mat:
            raise LearningMaterialNotFoundException()
        mod = await self.repo.get_module(mat.module_id)
        if not mod or mod.course_id != course_id:
            raise LearningMaterialNotFoundException()

        if role == ContextualRole.STUDENT and not is_admin:
            if not mat.is_published or not mod.is_published:
                raise LearningMaterialNotFoundException()
            mod_map = {mod.id: mod.title}
            if mod.prerequisite_module_id:
                prereq_obj = await self.repo.get_module(mod.prerequisite_module_id, include_materials=False)
                if prereq_obj:
                    mod_map[prereq_obj.id] = prereq_obj.title
            is_locked, lock_reason = await LearningModuleService(self.db, self.repo)._resolve_student_lock(
                mod, user_id, mod_map
            )
            if is_locked:
                raise ModuleLockedException(lock_reason or "Bài học đang tạm khóa.")

            unpassed_ids = await self.repo.get_unpassed_blocking_checkpoints(material_id, user_id)
            if unpassed_ids:
                raise UncompletedCheckpointsException(
                    f"Cần vượt qua {len(unpassed_ids)} mốc kiểm tra bắt buộc trước khi hoàn thành học liệu."
                )
            unpassed_socratic = await self.repo.get_unpassed_required_socratic_sections(material_id, user_id)
            if isinstance(unpassed_socratic, (list, tuple, set)) and unpassed_socratic:
                raise UncompletedCheckpointsException(
                    "Cần hoàn thành câu hỏi đối thoại Socratic bắt buộc trước khi hoàn thành học liệu."
                )

        await self.repo.mark_material_completed(user_id, material_id)
