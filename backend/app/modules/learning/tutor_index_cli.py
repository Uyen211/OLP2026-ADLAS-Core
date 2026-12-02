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

"""Index published document text or purge expired tutor conversations."""

import argparse
import asyncio
import json
import logging
from hashlib import file_digest
from pathlib import Path
from uuid import UUID

from app.core.database import AsyncSessionLocal
from app.modules.ai_gateway.service import AIGatewayService
from app.modules.learning.models import LearningMaterial, LearningModule
from app.modules.learning.service import LearningMaterialService
from sqlalchemy import select, text

logger = logging.getLogger(__name__)
MODEL = "gemini-embedding-2"
FORMATS = {".pdf", ".pptx", ".docx", ".md"}


def managed_path(file_url: str) -> Path | None:
    resolved = LearningMaterialService._resolve_local_path(file_url)
    if not resolved:
        return None
    path = Path(resolved).resolve()
    root = Path(LearningMaterialService._resolve_base_upload_dir()).resolve()
    return path if path.is_relative_to(root) and path.suffix.lower() in FORMATS else None


def revision(path: Path) -> str:
    with path.open("rb") as file:
        return "viewer-v1:" + file_digest(file, "sha256").hexdigest()


def extract(path: Path) -> list[tuple[int, str, str]]:
    service = LearningMaterialService(None)
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        import pypdf

        reader = pypdf.PdfReader(str(path))
        pages = [(f"Trang {i}", page.extract_text() or "") for i, page in enumerate(reader.pages, 1)]
    else:
        extractors = {
            ".pptx": service._extract_pptx_slides,
            ".docx": service._extract_docx_sections,
            ".md": service._extract_markdown_sections,
        }
        items = extractors[suffix](str(path))
        pages = [(item["title"], "\n".join(item["content_lines"])) for item in items]
    chunks = []
    for position, (title, content) in enumerate(pages, 1):
        if content.strip() in {"(Tài liệu chưa có nội dung văn bản)", "(Tài liệu trống)"}:
            continue
        words = content.split()
        for offset in range(0, len(words), 350):
            chunks.append((position, title, " ".join(words[offset:offset + 400])))
            if offset + 400 >= len(words):
                break
    return chunks


async def index_material(material_id: UUID, *, embed: bool) -> None:
    if embed:
        await index_material(material_id, embed=False)
    async with AsyncSessionLocal() as db:
        row = (await db.execute(select(LearningMaterial.file_url).where(
            LearningMaterial.id == material_id
        ))).scalar_one_or_none()
    path = managed_path(row) if row else None
    if not path:
        return
    rev = await asyncio.to_thread(revision, path)
    async with AsyncSessionLocal() as db:
        exists = await db.execute(text("""
            SELECT count(*) > 0 AND (NOT :embed OR bool_and(embedding IS NOT NULL
                AND metadata->>'model' = :model))
            FROM learning.document_chunks
            WHERE material_id = :id AND metadata->>'tutor_revision' = :rev
        """), {"id": material_id, "rev": rev, "embed": embed, "model": MODEL})
        if exists.scalar_one():
            return
    chunks = await asyncio.to_thread(extract, path)
    gateway = AIGatewayService()
    vectors = [await gateway.tutor_embedding(content) if embed else None for _, _, content in chunks]
    async with AsyncSessionLocal.begin() as db:
        material = (await db.execute(select(LearningMaterial).where(
            LearningMaterial.id == material_id
        ).with_for_update())).scalar_one_or_none()
        if not material or not material.is_published or material.file_url != row:
            return
        module = await db.get(LearningModule, material.module_id)
        if not module or not module.is_published or await asyncio.to_thread(revision, path) != rev:
            return
        await db.execute(text("""
            DELETE FROM learning.document_chunks WHERE material_id = :id AND metadata ? 'tutor_revision'
        """), {"id": material_id})
        for index, ((position, title, content), vector) in enumerate(zip(chunks, vectors, strict=True)):
            await db.execute(text("""
                INSERT INTO learning.document_chunks(material_id, chunk_index, heading_title, content,
                                                     metadata, embedding)
                VALUES (:id, :index, :title, :content, CAST(:metadata AS jsonb), CAST(:vector AS vector))
            """), {"id": material_id, "index": index, "title": title[:255], "content": content,
                "metadata": json.dumps({"tutor_revision": rev, "position": position, "model": MODEL}),
                "vector": json.dumps(vector) if vector else None})


async def run(action: str, course_id: UUID | None, embed: bool) -> None:
    async with AsyncSessionLocal.begin() as db:
        if action == "purge-expired":
            await db.execute(text("DELETE FROM learning.tutor_conversations WHERE expires_at <= now()"))
            await db.execute(text("DELETE FROM learning.tutor_requests WHERE created_at < now() - interval '1 day'"))
            return
        await db.execute(text("""
            INSERT INTO learning.tutor_index_jobs (material_id,file_url)
            SELECT m.id,m.file_url FROM learning.learning_materials m
            JOIN learning.modules n ON n.id=m.module_id
            WHERE m.is_published AND n.is_published AND m.file_url IS NOT NULL
              AND (CAST(:course AS uuid) IS NULL OR n.course_id=:course)
            ON CONFLICT (material_id) DO UPDATE
            SET file_url=EXCLUDED.file_url, next_check=now(), failures=0
            WHERE learning.tutor_index_jobs.file_url IS DISTINCT FROM EXCLUDED.file_url
        """), {"course": course_id})
        ids = (await db.execute(text("""
            WITH eligible AS (
                SELECT job.material_id FROM learning.tutor_index_jobs job
                JOIN learning.learning_materials m ON m.id=job.material_id
                JOIN learning.modules n ON n.id=m.module_id
                WHERE m.is_published AND n.is_published AND job.lease_until<=now()
                  AND (CAST(:course AS uuid) IS NULL OR n.course_id=:course)
                  AND (:backfill OR job.next_check<=now())
                ORDER BY job.next_check, job.material_id
                LIMIT :limit FOR UPDATE OF job SKIP LOCKED
            )
            UPDATE learning.tutor_index_jobs job SET lease_until=now()+interval '30 minutes'
            FROM eligible WHERE eligible.material_id=job.material_id
            RETURNING job.material_id
        """), {"course": course_id, "backfill": action == "backfill",
                 "limit": None if action == "backfill" else 20})).scalars().all()
    failed = False
    for material_id in ids:
        succeeded = False
        try:
            await index_material(material_id, embed=embed)
            succeeded = True
        except Exception:  # noqa: BLE001 - isolate unreadable documents from the batch.
            failed = True
            logger.warning("Tutor indexing failed for material %s", material_id)
        finally:
            async with AsyncSessionLocal.begin() as db:
                await db.execute(text("""
                    UPDATE learning.tutor_index_jobs
                    SET lease_until=now(), failures=CASE WHEN :ok THEN 0 ELSE failures+1 END,
                        next_check=CASE WHEN :ok THEN now()+interval '5 minutes'
                            WHEN failures>=2 THEN 'infinity'::timestamptz
                            ELSE now()+(5*(1<<failures))*interval '1 minute' END
                    WHERE material_id=:id
                """), {"id": material_id, "ok": succeeded})
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("backfill", "refresh", "purge-expired"))
    parser.add_argument("--course-id", type=UUID)
    parser.add_argument("--embed", action="store_true", help="Send published text to configured provider")
    args = parser.parse_args()
    asyncio.run(run(args.action, args.course_id, args.embed))
