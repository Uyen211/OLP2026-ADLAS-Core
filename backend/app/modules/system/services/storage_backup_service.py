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

"""Quota configuration and database backup lifecycle mixin for StorageAdminService."""

import asyncio
from app.core.config import settings
import os
import subprocess
import tempfile
import uuid
from datetime import datetime, timezone
from typing import List, Optional

import boto3
from botocore.config import Config
from fastapi import HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.engine import make_url

from app.modules.system.models import BackupHistory, SystemAuditLog, SystemQuota, User
from app.modules.system.storage_schemas import (
    BackupHistoryItem,
    BackupTriggerResponse,
    GlobalQuotaConfig,
    GlobalQuotaUpdateRequest,
)


class StorageBackupMixin:
    """Handles global quota configuration and S3-backed pg_dump snapshots."""

    async def get_global_quotas(self) -> GlobalQuotaConfig:
        """Retrieve current global file upload and storage quotas."""
        result = await self.db.execute(select(SystemQuota).limit(1))
        quota = result.scalar_one_or_none()

        if not quota:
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
        """Update global file upload quotas (AC-02, E-STORAGE-01, BR-STORAGE-02)."""
        if not (5 <= payload.max_slide_mb <= 100):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "E-STORAGE-01", "message": "Dung lượng slide tối đa phải từ 5 đến 100 MB."},
            )
        if not (50 <= payload.max_video_mb <= 1000):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "E-STORAGE-01", "message": "Dung lượng video tối đa phải từ 50 đến 1000 MB."},
            )
        if not (5 <= payload.max_submission_mb <= 50):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "E-STORAGE-01", "message": "Dung lượng bài nộp tối đa phải từ 5 đến 50 MB."},
            )
        if not (1 <= payload.max_course_storage_gb <= 50):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "E-STORAGE-01", "message": "Hạn mức lưu trữ môn học phải từ 1 đến 50 GB."},
            )
        if not (50 <= payload.warning_threshold_pct <= 95):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail={"code": "E-STORAGE-01", "message": "Ngưỡng cảnh báo dung lượng phải từ 50% đến 95%."},
            )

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
        """Trigger manual full snapshot backup of all academic schemas (Subflow A-1 / AC-03)."""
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
            raise HTTPException(
                status_code=503,
                detail=f"Không tạo được backup thật; chưa ghi nhận COMPLETED ({type(exc).__name__}).",
            ) from exc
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
