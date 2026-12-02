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

"""File extraction helpers for PDF, PPTX, DOCX, and Markdown learning materials."""

import os
from app.core.config import settings
import uuid
from app.modules.learning.exceptions import (
    InvalidMaterialFormatException,
    LearningMaterialNotFoundException,
)


class MaterialExtractorMixin:
    """Pure/local-FS extraction helpers mixed into LearningMaterialService."""

    @staticmethod
    def _resolve_base_upload_dir() -> str:
        base_upload_dir = os.getenv("UPLOAD_DIR")
        if base_upload_dir:
            return base_upload_dir
        if os.path.exists("/app"):
            return settings.UPLOAD_DIR
        return os.path.join(os.path.expanduser("~"), ".adlas", "uploads")

    @classmethod
    def _resolve_local_path(cls, raw_path: str) -> str:
        if not raw_path:
            return raw_path
        normalized = raw_path.replace("\\", "/")
        if normalized.startswith("http://") or normalized.startswith("https://"):
            return raw_path
        base_dir = cls._resolve_base_upload_dir()
        if normalized.startswith("materials/"):
            return os.path.join(base_dir, normalized)
        marker = "/materials/"
        if marker in normalized:
            return os.path.join(base_dir, "materials/" + normalized.split(marker, 1)[1])
        return raw_path

    def _pdf_cache_dir(self, material_id: uuid.UUID) -> str:
        cache_dir = os.path.join(self._resolve_base_upload_dir(), ".preview_cache", str(material_id))
        os.makedirs(cache_dir, exist_ok=True)
        return cache_dir

    def _read_socratic_source(self, file_path: str, section_index: int) -> tuple[str, str]:
        extension = os.path.splitext(file_path)[1].lower()
        if extension == ".pdf":
            import pypdf

            reader = pypdf.PdfReader(file_path)
            if section_index <= len(reader.pages):
                content = reader.pages[section_index - 1].extract_text() or ""
                title = next((line.strip()[:90] for line in content.splitlines() if line.strip()), "")
                return title or f"Trang {section_index}", content
        else:
            extractors = {
                ".pptx": self._extract_pptx_slides,
                ".docx": self._extract_docx_sections,
                ".md": self._extract_markdown_sections,
            }
            extractor = extractors.get(extension)
            if extractor is None:
                raise InvalidMaterialFormatException("Socratic chỉ hỗ trợ học liệu PDF, PPTX, DOCX và Markdown.")
            items = extractor(file_path)
            if section_index <= len(items):
                item = items[section_index - 1]
                lines = item["content_lines"]
                if lines in (["(Tài liệu chưa có nội dung văn bản)"], ["(Tài liệu trống)"]):
                    return item["title"], ""
                return item["title"], "\n".join(lines)

        raise LearningMaterialNotFoundException("Không tìm thấy trang hoặc đề mục của học liệu.")

    def _extract_pdf_pages(self, file_path: str, course_id: uuid.UUID, material_id: uuid.UUID) -> list[dict]:
        import pypdf
        import pypdfium2 as pdfium

        reader = pypdf.PdfReader(file_path)
        pdf_doc = pdfium.PdfDocument(file_path)
        cache_dir = self._pdf_cache_dir(material_id)
        items: list[dict] = []
        try:
            for idx, page in enumerate(reader.pages, start=1):
                img_path = os.path.join(cache_dir, f"page_{idx}.png")
                if not os.path.exists(img_path) or os.path.getmtime(file_path) > os.path.getmtime(img_path):
                    bitmap = pdf_doc[idx - 1].render(scale=130 / 72)
                    bitmap.to_pil().save(img_path)
                raw_lines = [ln.strip() for ln in (page.extract_text() or "").splitlines() if ln.strip()]
                title = raw_lines[0][:90] if raw_lines else f"Trang {idx}"
                items.append(
                    {
                        "index": idx,
                        "title": title,
                        "content_lines": raw_lines[:6],
                        "image_url": f"/courses/{course_id}/learning/materials/{material_id}/pages/{idx}/image",
                    }
                )
        finally:
            pdf_doc.close()
        return items

    def _extract_pptx_slides(self, file_path: str) -> list[dict]:
        from pptx import Presentation

        prs = Presentation(file_path)
        items: list[dict] = []
        for idx, slide in enumerate(prs.slides, start=1):
            title_text = slide.shapes.title.text.strip() if slide.shapes.title and slide.shapes.title.text else ""
            lines: list[str] = []
            for shape in slide.shapes:
                if not shape.has_text_frame:
                    continue
                if slide.shapes.title and shape == slide.shapes.title:
                    continue
                for para in shape.text_frame.paragraphs:
                    txt = para.text.strip()
                    if txt:
                        lines.append(txt)
            items.append(
                {
                    "index": idx,
                    "title": title_text or f"Slide {idx}",
                    "content_lines": lines,
                    "image_url": None,
                }
            )
        return items

    def _extract_docx_sections(self, file_path: str) -> list[dict]:
        from docx import Document

        doc = Document(file_path)
        sections: list[dict] = []
        current_title = "Nội dung tài liệu"
        current_lines: list[str] = []
        for para in doc.paragraphs:
            txt = para.text.strip()
            if not txt:
                continue
            style_name = (para.style.name or "").lower() if para.style else ""
            if "heading" in style_name:
                if current_lines:
                    sections.append(
                        {"index": len(sections) + 1, "title": current_title, "content_lines": current_lines, "image_url": None}
                    )
                    current_lines = []
                current_title = txt
            else:
                current_lines.append(txt)

        if current_lines or not sections:
            sections.append(
                {
                    "index": len(sections) + 1,
                    "title": current_title,
                    "content_lines": current_lines or ["(Tài liệu chưa có nội dung văn bản)"],
                    "image_url": None,
                }
            )
        return sections

    def _extract_markdown_sections(self, file_path: str) -> list[dict]:
        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            raw = f.read()

        sections: list[dict] = []
        current_title = "Giới thiệu"
        current_lines: list[str] = []
        in_code_block = False
        for line in raw.splitlines():
            stripped = line.strip()
            if stripped.startswith("```"):
                in_code_block = not in_code_block
                current_lines.append(line)
            elif not in_code_block and stripped.startswith("#"):
                heading_text = stripped.lstrip("#").strip()
                if current_lines:
                    sections.append(
                        {"index": len(sections) + 1, "title": current_title, "content_lines": current_lines, "image_url": None}
                    )
                    current_lines = []
                current_title = heading_text or current_title
            else:
                current_lines.append(line)

        if current_lines or not sections:
            sections.append(
                {
                    "index": len(sections) + 1,
                    "title": current_title,
                    "content_lines": current_lines or ["(Tài liệu trống)"],
                    "image_url": None,
                }
            )
        return sections
