# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

import asyncio
import os
import subprocess
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import HTTPException, status
import boto3
from botocore.config import Config
from sqlalchemy import desc, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.engine import make_url
from app.core.config import settings
from app.modules.assessment.models import AssignmentMilestone, SubmissionArtifact
from app.modules.system.models import BackupHistory, SystemAuditLog, SystemQuota, User
from app.modules.system.storage_schemas import (
    BackupHistoryItem,
    BackupTriggerResponse,
    DatabaseSchemaStats,
    GlobalQuotaConfig,
    GlobalQuotaUpdateRequest,
    OrphanedCleanupResponse, QuarantinePurgeResponse,
    OrphanedFileItem,
    OrphanedFilesScanResponse,
    StorageBucketStats,
    VectorIndexStatus,
)


class StorageAdminService:
    """
    Administrative service for PostgreSQL 7-schema statistics,
    pgvector HNSW maintenance, S3 bucket storage quotas, and backup lifecycles.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    def _s3(self):
        return boto3.client(
            "s3", endpoint_url=settings.MINIO_ENDPOINT,
            aws_access_key_id=settings.MINIO_ROOT_USER,
            aws_secret_access_key=settings.MINIO_ROOT_PASSWORD,
            region_name="us-east-1",
            config=Config(s3={"addressing_style": "path"}, signature_version="s3v4"),
        )

    async def _referenced_storage_keys(self) -> set[str]:
        result = await self.db.execute(text("""
            SELECT storage_key AS key FROM assessment.submission_artifacts WHERE storage_key IS NOT NULL
            UNION
            SELECT guide_artifact_key AS key FROM assessment.assignment_milestones WHERE guide_artifact_key IS NOT NULL
        """))
        return {str(row.key) for row in result if row.key}

    async def get_database_schemas(self) -> List[DatabaseSchemaStats]:
        """
        Collect storage consumption and record counts across all 7 business schemas.
        """
        result = await self.db.execute(text("""
            SELECT n.nspname AS schema_name,
                   COUNT(c.oid)::int AS table_count,
                   COALESCE(SUM(GREATEST(s.n_live_tup, 0)), 0)::bigint AS record_count,
                   COALESCE(SUM(pg_total_relation_size(c.oid)), 0)::bigint AS size_bytes
              FROM pg_namespace n
              LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relkind IN ('r', 'p')
              LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
             WHERE n.nspname = ANY(:schemas)
             GROUP BY n.nspname
        """), {"schemas": ["identity", "system", "course", "learning", "assessment", "examination", "gradebook", "analytics"]})
        rows = {row.schema_name: row for row in result}
        descriptions = {
            "identity": "Accounts, credentials, and session records",
            "system": "Platform configuration, audit logs, and event queues",
            "course": "Courses, enrollments, and study groups",
            "learning": "Learning materials and vector embeddings",
            "assessment": "Assignments, submissions, and Viva records",
            "examination": "Question banks, quizzes, and attempt records",
            "gradebook": "Grade items, source scores, and calculation evidence",
            "analytics": "Learning analytics and cohort reporting",
        }
        return [DatabaseSchemaStats(
            schema_name=name, description=description,
            table_count=int(rows[name].table_count) if name in rows else 0,
            record_count=int(rows[name].record_count) if name in rows else 0,
            size_mb=round(int(rows[name].size_bytes) / (1024 * 1024), 2) if name in rows else 0,
            status="HEALTHY" if name in rows else "ATTENTION",
        ) for name, description in descriptions.items()]

    async def get_vector_index_status(self) -> VectorIndexStatus:
        """Read the configured vector table/index from PostgreSQL catalogs."""
        row = (await self.db.execute(text("""
            SELECT i.indexname, i.indexdef,
                   COALESCE(s.n_live_tup, 0)::bigint AS vector_count,
                   EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = to_regclass('learning.document_chunks')) AS table_exists
              FROM (SELECT schemaname, indexname, indexdef FROM pg_indexes
                     WHERE schemaname='learning' AND tablename='document_chunks'
                       AND indexdef ILIKE '%USING hnsw%'
                     ORDER BY indexname LIMIT 1) i
              LEFT JOIN pg_stat_user_tables s ON s.schemaname=i.schemaname AND s.relname='document_chunks'
        """))).first()
        if row is None:
            return VectorIndexStatus(
                table_name="learning.document_chunks", index_name="unavailable", algorithm="HNSW",
                indexed_vectors_count=0, index_exists=False,
            )
        import re
        options = row.indexdef or ""
        m_match = re.search(r"m=(\d+)", options)
        ef_match = re.search(r"ef_construction=(\d+)", options)
        return VectorIndexStatus(
            table_name="learning.document_chunks", index_name=row.indexname,
            algorithm="HNSW", m_parameter=int(m_match.group(1)) if m_match else 16,
            ef_construction=int(ef_match.group(1)) if ef_match else 64,
            indexed_vectors_count=int(row.vector_count or 0), index_exists=True,
        )

    async def reindex_vector_index(
        self,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> VectorIndexStatus:
        """
        Execute pgvector HNSW re-index optimization (Rule BR-SYS-06).
        Parameters: m=16, ef_construction=64, sub-15ms similarity search.
        """
        current = await self.get_vector_index_status()
        if not current.index_exists:
            raise HTTPException(status_code=409, detail="No HNSW index exists on learning.document_chunks; re-index was not run.")
        await self.db.execute(text(f"REINDEX INDEX learning.{current.index_name}"))

        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="REINDEX_VECTOR_HNSW",
            module="storage",
            severity="INFO",
            details={
                "index_name": current.index_name,
                "algorithm": "HNSW",
                "m": 16,
                "ef_construction": 64,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return await self.get_vector_index_status()

    async def get_storage_buckets(self) -> List[StorageBucketStats]:
        """
        Query S3 storage consumption across the 3 primary buckets.
        """
        client = self._s3()
        try:
            listed = await asyncio.to_thread(client.list_buckets)
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Không thể lấy danh sách bucket S3 ({type(exc).__name__}).") from exc
        descriptions = {
            settings.MINIO_BUCKET_MATERIALS: "Course materials",
            settings.MINIO_BUCKET_SUBMISSIONS: "Student submissions",
            "adlas-voice-feedback": "Viva voice feedback",
        }
        bucket_names = [bucket["Name"] for bucket in listed.get("Buckets", [])]
        async def inspect_bucket(bucket: str) -> StorageBucketStats:
            def list_objects():
                count = size = 0
                paginator = client.get_paginator("list_objects_v2")
                for page in paginator.paginate(Bucket=bucket):
                    objects = page.get("Contents", [])
                    count += len(objects)
                    size += sum(int(obj.get("Size", 0)) for obj in objects)
                return count, size
            try:
                count, size = await asyncio.to_thread(list_objects)
            except Exception as exc:
                raise HTTPException(status_code=503, detail=f"Không thể đọc bucket S3 '{bucket}': {type(exc).__name__}.") from exc
            return StorageBucketStats(
                bucket_name=bucket, description=descriptions.get(bucket, "S3 bucket"), object_count=count,
                size_mb=round(size / (1024 * 1024), 2), max_quota_mb=None, usage_pct=None, status="NORMAL",
            )
        return await asyncio.gather(*(inspect_bucket(bucket) for bucket in bucket_names))

    async def scan_orphaned_files(self) -> OrphanedFilesScanResponse:
        """
        Scan S3 buckets for unreferenced files older than 24 hours (Rule BR-SYS-07).
        """
        client = self._s3()
        referenced = await self._referenced_storage_keys()
        cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
        try:
            listed = await asyncio.to_thread(client.list_buckets)
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Không thể lấy danh sách bucket S3 ({type(exc).__name__}).") from exc
        bucket_names = [bucket["Name"] for bucket in listed.get("Buckets", [])]
        items: list[OrphanedFileItem] = []
        try:
            for bucket in bucket_names:
                paginator = client.get_paginator("list_objects_v2")
                pages = await asyncio.to_thread(lambda b=bucket: list(paginator.paginate(Bucket=b, Prefix="temp/")))
                for page in pages:
                    for obj in page.get("Contents", []):
                        key = str(obj["Key"])
                        modified = obj["LastModified"]
                        if modified.tzinfo is None:
                            modified = modified.replace(tzinfo=timezone.utc)
                        if modified <= cutoff and key not in referenced:
                            items.append(OrphanedFileItem(
                                file_id=f"{bucket}:{key}", bucket_name=bucket, file_path=key,
                                size_bytes=int(obj.get("Size", 0)), uploaded_at=modified,
                                age_hours=round((datetime.now(timezone.utc) - modified).total_seconds() / 3600, 1),
                            ))
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Không thể quét đối tượng S3: {type(exc).__name__}.") from exc
        total_size_bytes = sum(item.size_bytes for item in items)
        total_size_mb = round(total_size_bytes / (1024 * 1024), 2)

        return OrphanedFilesScanResponse(
            total_orphaned_files=len(items),
            total_size_mb=total_size_mb,
            items=items,
            scanned_at=datetime.utcnow(),
        )

    async def cleanup_orphaned_files(
        self,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> OrphanedCleanupResponse:
        """
        Clean up identified orphaned files.
        Guarantees student submissions and official gradebooks are never touched (BR-STORAGE-01).
        """
        scan = await self.scan_orphaned_files()
        referenced = await self._referenced_storage_keys()
        candidates = [item for item in scan.items if item.file_path.startswith("temp/") and item.file_path not in referenced]
        client = self._s3()
        quarantine_prefix = f"quarantine/{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}/"
        quarantined = 0
        for item in candidates:
            # First action is reversible quarantine, never permanent deletion.
            # A later retention worker may purge only after a second reference scan.
            quarantine_key = f"{quarantine_prefix}{item.file_path.removeprefix('temp/')}"
            await asyncio.to_thread(
                client.copy_object,
                Bucket=item.bucket_name,
                CopySource={"Bucket": item.bucket_name, "Key": item.file_path},
                Key=quarantine_key,
                MetadataDirective="COPY",
            )
            await asyncio.to_thread(client.delete_object, Bucket=item.bucket_name, Key=item.file_path)
            quarantined += 1
        freed_mb = 0.0

        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="CLEANUP_ORPHANED_FILES",
            module="storage",
            severity="WARNING",
            details={
                "deleted_count": 0,
                "quarantined_count": quarantined,
                "freed_mb": freed_mb,
                "rule": "BR-STORAGE-01",
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return OrphanedCleanupResponse(
            cleaned_count=0,
            quarantined_count=quarantined,
            freed_mb=freed_mb,
            message=f"Quarantined {quarantined} orphaned objects; permanent deletion requires a second reference scan.",
            completed_at=datetime.utcnow(),
        )

    async def purge_quarantined_files(self, actor: User, *, retention_hours: int = 24,
                                      ip_address: Optional[str] = None,
                                      user_agent: Optional[str] = None) -> QuarantinePurgeResponse:
        """Second, explicit destructive phase after a fresh reference recheck.

        Only objects under ``quarantine/`` older than the retention window are
        considered. Active application references are checked again before each
        delete; this endpoint is intentionally separate from orphan scanning.
        """
        if retention_hours < 1:
            raise HTTPException(status_code=422, detail="retention_hours phải >= 1.")
        client = self._s3()
        referenced = await self._referenced_storage_keys()
        now = datetime.now(timezone.utc)
        purged = 0
        freed = 0
        listed = await asyncio.to_thread(client.list_buckets)
        for bucket in [item["Name"] for item in listed.get("Buckets", [])]:
            paginator = client.get_paginator("list_objects_v2")
            pages = await asyncio.to_thread(lambda b=bucket: list(paginator.paginate(Bucket=b, Prefix="quarantine/")))
            for page in pages:
                for obj in page.get("Contents", []):
                    modified = obj.get("LastModified")
                    if modified is None:
                        continue
                    if modified.tzinfo is None:
                        modified = modified.replace(tzinfo=timezone.utc)
                    if (now - modified).total_seconds() < retention_hours * 3600:
                        continue
                    key = str(obj["Key"])
                    original = key.split("/", 2)[-1]
                    if f"temp/{original}" in referenced or key in referenced:
                        continue
                    await asyncio.to_thread(client.delete_object, Bucket=bucket, Key=key)
                    purged += 1
                    freed += int(obj.get("Size", 0))
        self.db.add(SystemAuditLog(
            actor_id=actor.id, actor_email=actor.email,
            action="PURGE_QUARANTINED_FILES", module="storage", severity="WARNING",
            details={"purged_count": purged, "freed_mb": round(freed / (1024 * 1024), 2),
                     "retention_hours": retention_hours, "second_reference_scan": True},
            ip_address=ip_address, user_agent=user_agent,
        ))
        await self.db.commit()
        return QuarantinePurgeResponse(
            purged_count=purged, freed_mb=round(freed / (1024 * 1024), 2),
            message=f"Đã đối soát lần hai và xóa {purged} tệp quarantine an toàn.",
        )

    async def get_global_quotas(self) -> GlobalQuotaConfig:
        """Retrieve current global file upload and storage quotas."""
        result = await self.db.execute(select(SystemQuota).limit(1))
        quota = result.scalar_one_or_none()

        if not quota:
            # Default initial quota
            return GlobalQuotaConfig(
                max_slide_mb=50,
                max_video_mb=500,
                max_submission_mb=25,
                max_course_storage_gb=10,
                warning_threshold_pct=85,
                updated_at=datetime.utcnow(),
            )

        return GlobalQuotaConfig(
            max_slide_mb=quota.max_slide_mb,
            max_video_mb=quota.max_video_mb,
            max_submission_mb=quota.max_submission_mb,
            max_course_storage_gb=quota.max_course_storage_gb,
            warning_threshold_pct=quota.warning_threshold_pct,
            updated_at=quota.updated_at,
        )

    async def update_global_quotas(
        self,
        payload: GlobalQuotaUpdateRequest,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> GlobalQuotaConfig:
        """
        Update global file upload quotas.
        Enforces Rule AC-02, E-STORAGE-01, and BR-STORAGE-02.
        """
        # Validate Slide/PDF size (5 - 100 MB)
        if not (5 <= payload.max_slide_mb <= 100):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Slide file size must be between 5 and 100 MB (Rule AC-02).",
            )

        # Validate Video size (50 - 1000 MB)
        if not (50 <= payload.max_video_mb <= 1000):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Video file size must be between 50 and 1000 MB.",
            )

        # Validate Submission size (5 - 50 MB)
        if not (5 <= payload.max_submission_mb <= 50):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Submission file size must be between 5 and 50 MB (Rule AC-01).",
            )

        # Validate Course Quota (1 - 50 GB)
        if not (1 <= payload.max_course_storage_gb <= 50):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Course storage quota must be between 1 and 50 GB.",
            )

        # Validate Warning Threshold (50 - 95%)
        if not (50 <= payload.warning_threshold_pct <= 95):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Warning threshold must be between 50% and 95%.",
            )

        # Query or create singleton row
        result = await self.db.execute(select(SystemQuota).limit(1))
        quota = result.scalar_one_or_none()

        if not quota:
            quota = SystemQuota(
                id=uuid.uuid4(),
                max_slide_mb=payload.max_slide_mb,
                max_video_mb=payload.max_video_mb,
                max_submission_mb=payload.max_submission_mb,
                max_course_storage_gb=payload.max_course_storage_gb,
                warning_threshold_pct=payload.warning_threshold_pct,
                updated_by=actor.id,
                updated_at=datetime.utcnow(),
            )
            self.db.add(quota)
        else:
            quota.max_slide_mb = payload.max_slide_mb
            quota.max_video_mb = payload.max_video_mb
            quota.max_submission_mb = payload.max_submission_mb
            quota.max_course_storage_gb = payload.max_course_storage_gb
            quota.warning_threshold_pct = payload.warning_threshold_pct
            quota.updated_by = actor.id
            quota.updated_at = datetime.utcnow()

        # Audit trail (BR-SYS-03)
        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="UPDATE_GLOBAL_QUOTAS",
            module="storage",
            severity="WARNING",
            details={
                "max_slide_mb": payload.max_slide_mb,
                "max_video_mb": payload.max_video_mb,
                "max_submission_mb": payload.max_submission_mb,
                "max_course_storage_gb": payload.max_course_storage_gb,
                "warning_threshold_pct": payload.warning_threshold_pct,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return GlobalQuotaConfig(
            max_slide_mb=quota.max_slide_mb,
            max_video_mb=quota.max_video_mb,
            max_submission_mb=quota.max_submission_mb,
            max_course_storage_gb=quota.max_course_storage_gb,
            warning_threshold_pct=quota.warning_threshold_pct,
            updated_at=quota.updated_at,
        )

    async def trigger_manual_backup(
        self,
        actor: User,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> BackupTriggerResponse:
        """
        Trigger manual full snapshot backup of all academic schemas (Subflow A-1 / AC-03).
        """
        now = datetime.now(timezone.utc)
        timestamp_str = now.strftime("%Y%m%d_%H%M%S")
        backup_name = f"adlas_core_snapshot_{timestamp_str}.dump"
        bucket = "adlas-backups"
        key = f"academic/{backup_name}"
        descriptor, local_path = tempfile.mkstemp(suffix=".dump")
        os.close(descriptor)
        database_url = make_url(settings.DATABASE_URL)
        env = os.environ.copy()
        if database_url.password:
            env["PGPASSWORD"] = database_url.password
        command = [
            "pg_dump", "-Fc", "--no-owner", "--no-acl",
            "-h", database_url.host or "postgres", "-p", str(database_url.port or 5432),
            "-U", database_url.username or "postgres", "-d", database_url.database or "postgres",
            "-f", local_path,
        ]
        try:
            result = await asyncio.to_thread(subprocess.run, command, env=env, capture_output=True, text=True, timeout=300)
            if result.returncode != 0:
                raise RuntimeError("pg_dump failed")
            file_size_bytes = os.path.getsize(local_path)
            client = self._s3()
            def ensure_backup_bucket():
                try:
                    client.head_bucket(Bucket=bucket)
                except Exception as head_error:
                    response = getattr(head_error, "response", {})
                    code = str(response.get("Error", {}).get("Code", ""))
                    if code not in {"404", "NoSuchBucket", "NotFound"}:
                        raise
                    client.create_bucket(Bucket=bucket)
            await asyncio.to_thread(ensure_backup_bucket)
            await asyncio.to_thread(client.upload_file, local_path, bucket, key)
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Không tạo được backup thật; chưa ghi nhận COMPLETED ({type(exc).__name__}).") from exc
        finally:
            try:
                os.unlink(local_path)
            except OSError:
                pass
        storage_path = f"s3://{bucket}/{key}"
        backup_record = BackupHistory(
            id=uuid.uuid4(), backup_name=backup_name,
            file_size_bytes=file_size_bytes, storage_path=storage_path,
            created_by=actor.id, created_at=now, status="COMPLETED",
        )
        self.db.add(backup_record)

        audit = SystemAuditLog(
            actor_id=actor.id,
            actor_email=actor.email,
            action="MANUAL_BACKUP_TRIGGER",
            module="storage",
            severity="INFO",
            details={
                "backup_name": backup_name,
                "file_size_bytes": file_size_bytes,
                "storage_path": storage_path,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        self.db.add(audit)
        await self.db.commit()

        return BackupTriggerResponse(
            backup_id=backup_record.id,
            backup_name=backup_record.backup_name,
            file_size_bytes=backup_record.file_size_bytes,
            storage_path=backup_record.storage_path,
            status=backup_record.status,
            created_at=backup_record.created_at,
            created_by=actor.email,
        )

    async def get_backup_history(self) -> List[BackupHistoryItem]:
        """Fetch chronological list of manual and automated snapshots."""
        query = select(BackupHistory).order_by(desc(BackupHistory.created_at)).limit(20)
        result = await self.db.execute(query)
        rows = result.scalars().all()

        return [
            BackupHistoryItem(
                id=b.id,
                backup_name=b.backup_name,
                file_size_bytes=b.file_size_bytes,
                storage_path=b.storage_path,
                created_by=str(b.created_by) if b.created_by else "System Schedule",
                created_at=b.created_at,
                status=b.status,
            )
            for b in rows
        ]

    async def get_backup_download_url(self, backup_id: uuid.UUID) -> str:
        result = await self.db.execute(select(BackupHistory).where(BackupHistory.id == backup_id))
        backup = result.scalar_one_or_none()
        if not backup or backup.status != "COMPLETED" or not backup.storage_path:
            raise HTTPException(status_code=404, detail="Không tìm thấy bản backup đã hoàn tất.")
        try:
            bucket_and_key = backup.storage_path.removeprefix("s3://")
            bucket, key = bucket_and_key.split("/", 1)
            await asyncio.to_thread(self._s3().head_object, Bucket=bucket, Key=key)
            client = boto3.client(
                "s3", endpoint_url=settings.MINIO_PUBLIC_ENDPOINT,
                aws_access_key_id=settings.MINIO_ROOT_USER,
                aws_secret_access_key=settings.MINIO_ROOT_PASSWORD,
                region_name="us-east-1",
                config=Config(s3={"addressing_style": "path"}, signature_version="s3v4"),
            )
            return await asyncio.to_thread(
                client.generate_presigned_url, "get_object",
                Params={"Bucket": bucket, "Key": key}, ExpiresIn=900,
            )
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Không thể tạo liên kết tải backup.") from exc
