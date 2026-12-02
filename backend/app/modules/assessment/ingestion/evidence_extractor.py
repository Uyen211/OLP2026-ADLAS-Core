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

"""Extract citation-grounding text from the immutable submission artifact snapshot."""

import asyncio
import logging
import os
from typing import Optional

from app.modules.assessment.ingestion.document_summarizer import DocumentSummarizer
from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder
from app.modules.assessment.ingestion.repomix_client import RepomixClient

logger = logging.getLogger(__name__)
MAX_EVIDENCE_CHARS = 130_000


class SubmissionEvidenceExtractor:
    """Read exact saved file/Git snapshot evidence; never clone a mutable repository URL."""

    def __init__(self, repomix: Optional[RepomixClient] = None, documents: Optional[DocumentSummarizer] = None):
        self.repomix = repomix or RepomixClient(timeout=45.0)
        self.documents = documents or DocumentSummarizer()

    async def extract(self, path: str) -> Optional[str]:
        if not path or not os.path.isfile(path):
            return None
        extension = os.path.splitext(path)[1].lower()
        try:
            if extension in {".zip", ".tar", ".gz", ".tgz"}:
                builder = UniversalDigestBuilder(repomix_client=self.repomix)
                unpacked = await asyncio.to_thread(builder._safe_extract_archive, path, extension)
                try:
                    result = await self.repomix.pack_source_code(source_path=unpacked, max_tokens=45_000)
                    text = str(result.get("packed_xml") or "").strip()
                finally:
                    import shutil
                    await asyncio.to_thread(shutil.rmtree, unpacked, True)
            elif extension in {".pdf", ".docx", ".txt", ".md"}:
                if extension == ".pdf":
                    text = await asyncio.to_thread(self._extract_pdf_text, path)
                else:
                    text = await asyncio.to_thread(self.documents.extract_text_from_file, path)
            else:
                return None
        except Exception as exc:
            logger.warning("Unable to extract grading evidence from saved artifact (%s)", exc)
            return None
        text = text.strip()
        if len(text) < 40 or any(ord(char) < 32 and char not in "\n\r\t" for char in text):
            return None
        return text[:MAX_EVIDENCE_CHARS]

    @staticmethod
    def _extract_pdf_text(path: str) -> str:
        """Use text-layer extraction only; never treat an unreadable PDF's bytes as evidence."""
        import pypdf
        reader = pypdf.PdfReader(path)
        return "\n\n".join(
            (page.extract_text() or "").strip()
            for page in reader.pages
            if (page.extract_text() or "").strip()
        )
