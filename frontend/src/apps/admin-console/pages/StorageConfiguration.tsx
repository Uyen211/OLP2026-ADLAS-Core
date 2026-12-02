// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  DownloadCloud,
  RefreshCw,
} from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { StorageService } from "../../../services/storageService";
import {
  BackupHistoryItem,
  DatabaseSchemaStats,
  GlobalQuotaUpdatePayload,
  OrphanedFilesScanResponse,
  StorageBucketStats,
  VectorIndexStatus,
} from "../../../types/storage";
import { StorageQuotasBackupPanel } from "../components/StorageQuotasBackupPanel";
import { StorageSchemasBucketsPanel } from "../components/StorageSchemasBucketsPanel";

export const StorageConfiguration: React.FC = () => {
  // Data States
  const [schemas, setSchemas] = useState<DatabaseSchemaStats[]>([]);
  const [vectorStatus, setVectorStatus] = useState<VectorIndexStatus | null>(null);
  const [buckets, setBuckets] = useState<StorageBucketStats[]>([]);
  const [backups, setBackups] = useState<BackupHistoryItem[]>([]);
  const [orphanedScan, setOrphanedScan] = useState<OrphanedFilesScanResponse | null>(null);

  // Form Quota Edit States
  const [maxSlideMb, setMaxSlideMb] = useState(50);
  const [maxVideoMb, setMaxVideoMb] = useState(500);
  const [maxSubmissionMb, setMaxSubmissionMb] = useState(25);
  const [maxCourseStorageGb, setMaxCourseStorageGb] = useState(10);
  const [warningThresholdPct, setWarningThresholdPct] = useState(85);

  // Loading States
  const [isLoading, setIsLoading] = useState(false);
  const [isReindexing, setIsReindexing] = useState(false);
  const [isPurgingOrphaned, setIsPurgingOrphaned] = useState(false);
  const [isSavingQuotas, setIsSavingQuotas] = useState(false);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);

  // Feedback Notification
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const loadAllStorageData = useCallback(async () => {
    const [
      schemasRes,
      vectorRes,
      bucketsRes,
      quotasRes,
      backupsRes,
      orphanedRes,
    ] = await Promise.allSettled([
      StorageService.getDatabaseSchemas(),
      StorageService.getVectorIndexStatus(),
      StorageService.getStorageBuckets(),
      StorageService.getGlobalQuotas(),
      StorageService.getBackupHistory(),
      StorageService.scanOrphanedFiles(),
    ]);

    if (schemasRes.status === "fulfilled") setSchemas(schemasRes.value);
    if (vectorRes.status === "fulfilled") setVectorStatus(vectorRes.value);
    if (bucketsRes.status === "fulfilled") setBuckets(bucketsRes.value);
    if (backupsRes.status === "fulfilled") setBackups(backupsRes.value);
    if (orphanedRes.status === "fulfilled") setOrphanedScan(orphanedRes.value);
    if (quotasRes.status === "fulfilled") {
      setMaxSlideMb(quotasRes.value.max_slide_mb);
      setMaxVideoMb(quotasRes.value.max_video_mb);
      setMaxSubmissionMb(quotasRes.value.max_submission_mb);
      setMaxCourseStorageGb(quotasRes.value.max_course_storage_gb);
      setWarningThresholdPct(quotasRes.value.warning_threshold_pct);
    }

    const firstRejected = [schemasRes, vectorRes, bucketsRes, quotasRes, backupsRes, orphanedRes].find(
      (item): item is PromiseRejectedResult => item.status === "rejected"
    );
    if (firstRejected) {
      const reason = firstRejected.reason;
      showNotification(
        "error",
        reason instanceof Error ? reason.message : "Một số dịch vụ lưu trữ chưa phản hồi."
      );
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    loadAllStorageData().finally(() => setIsLoading(false));
  }, [loadAllStorageData]);

  // Handle Vector Reindex
  const handleReindex = async () => {
    setIsReindexing(true);
    try {
      const res = await StorageService.reindexVector();
      setVectorStatus(res);
      showNotification("success", "Đã lập lại chỉ mục pgvector HNSW thành công (m=16, ef_construction=64).");
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setIsReindexing(false);
    }
  };

  // Handle Purge Orphaned Files
  const handlePurgeOrphaned = async () => {
    if (!orphanedScan || orphanedScan.total_orphaned_files === 0) return;
    if (!window.confirm(`Dọn ${orphanedScan.total_orphaned_files} tệp tạm không còn tham chiếu (${orphanedScan.total_size_mb} MB)? Bài nộp sinh viên luôn được bảo vệ (BR-STORAGE-01).`)) {
      return;
    }

    setIsPurgingOrphaned(true);
    try {
      const res = await StorageService.cleanupOrphanedFiles();
      showNotification("success", res.message);
      const updatedScan = await StorageService.scanOrphanedFiles();
      setOrphanedScan(updatedScan);
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setIsPurgingOrphaned(false);
    }
  };

  // Handle Save Quotas
  const handleSaveQuotas = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation AC-02
    if (maxSlideMb < 5 || maxSlideMb > 100) {
      showNotification("error", "Dung lượng Slide/PDF phải từ 5 đến 100 MB (Quy tắc AC-02).");
      return;
    }
    if (maxVideoMb < 50 || maxVideoMb > 1000) {
      showNotification("error", "Dung lượng Video phải từ 50 đến 1000 MB.");
      return;
    }
    if (maxSubmissionMb < 5 || maxSubmissionMb > 50) {
      showNotification("error", "Dung lượng bài nộp phải từ 5 đến 50 MB (Quy tắc AC-01).");
      return;
    }
    if (maxCourseStorageGb < 1 || maxCourseStorageGb > 50) {
      showNotification("error", "Hạn mức lưu trữ môn học phải từ 1 đến 50 GB.");
      return;
    }

    const payload: GlobalQuotaUpdatePayload = {
      max_slide_mb: Number(maxSlideMb),
      max_video_mb: Number(maxVideoMb),
      max_submission_mb: Number(maxSubmissionMb),
      max_course_storage_gb: Number(maxCourseStorageGb),
      warning_threshold_pct: Number(warningThresholdPct),
    };

    setIsSavingQuotas(true);
    try {
      await StorageService.updateGlobalQuotas(payload);
      showNotification("success", "Đã cập nhật hạn mức tải tệp trên toàn bộ giao diện giảng viên và sinh viên.");
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setIsSavingQuotas(false);
    }
  };

  // Handle Manual Backup Trigger
  const handleTriggerBackup = async () => {
    if (!window.confirm("Xác nhận tạo bản sao lưu toàn bộ cơ sở dữ liệu và sổ điểm ngay lúc này?")) {
      return;
    }

    setIsCreatingBackup(true);
    try {
      await StorageService.triggerBackup();
      showNotification("success", "Đã tạo bản sao lưu thành công và lưu trữ trên kho đối tượng.");
      const updatedBackups = await StorageService.getBackupHistory();
      setBackups(updatedBackups);
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleDownloadBackup = async (backupId: string) => {
    const openedWindow = window.open("about:blank", "_blank", "noopener,noreferrer");
    try {
      const url = await StorageService.getBackupDownloadUrl(backupId);
      if (openedWindow) openedWindow.location.href = url;
      else window.location.assign(url);
    } catch (err: unknown) {
      openedWindow?.close();
      showNotification("error", err instanceof Error ? err.message : "Không thể tải backup.");
    }
  };

  const databaseSizeMb = schemas.reduce((total, schema) => total + schema.size_mb, 0);
  const objectStorageSizeMb = buckets.reduce((total, bucket) => total + bucket.size_mb, 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Quản trị Lưu trữ &amp; Sao lưu Dữ liệu
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Giám sát PostgreSQL, chỉ mục vector pgvector HNSW, kho đối tượng S3 và sao lưu dữ liệu (T1-C-M0-03).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => loadAllStorageData()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-pill shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
          <button
            type="button"
            disabled={isCreatingBackup}
            onClick={handleTriggerBackup}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-pill shadow-brand transition-all disabled:opacity-50"
          >
            <DownloadCloud className="w-4 h-4" />
            {isCreatingBackup ? "Đang đóng gói..." : "Tạo bản sao lưu ngay"}
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl border text-sm transition-all ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* Storage Overview Progress Card (Main Flow Step 2.a) */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Dung lượng đang theo dõi từ database và object storage
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900 tracking-tight">
                {schemas.length || buckets.length
                  ? `${((databaseSizeMb + objectStorageSizeMb) / 1024).toFixed(2)} GB`
                  : "—"}
              </span>
              <span className="text-xs text-slate-400 font-mono">Tổng hợp từ nguồn đã kết nối; chưa bao gồm quota ổ đĩa host.</span>
            </div>
          </div>
          <Badge variant={schemas.length && buckets.length ? "success" : "neutral"}>
            {schemas.length && buckets.length ? "SỐ LIỆU TRỰC TIẾP" : "ĐANG TẢI / CHƯA CÓ DỮ LIỆU"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            PostgreSQL: <strong>{(databaseSizeMb / 1024).toFixed(2)} GB</strong>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            S3 objects: <strong>{(objectStorageSizeMb / 1024).toFixed(2)} GB</strong>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Schemas + pgvector & Buckets + Orphaned */}
      <StorageSchemasBucketsPanel
        schemas={schemas}
        vectorStatus={vectorStatus}
        buckets={buckets}
        orphanedScan={orphanedScan}
        isReindexing={isReindexing}
        isPurgingOrphaned={isPurgingOrphaned}
        onReindex={() => void handleReindex()}
        onPurgeOrphaned={() => void handlePurgeOrphaned()}
      />

      <StorageQuotasBackupPanel
        maxSlideMb={maxSlideMb}
        maxVideoMb={maxVideoMb}
        maxSubmissionMb={maxSubmissionMb}
        maxCourseStorageGb={maxCourseStorageGb}
        isSavingQuotas={isSavingQuotas}
        backups={backups}
        onChangeSlideMb={setMaxSlideMb}
        onChangeVideoMb={setMaxVideoMb}
        onChangeSubmissionMb={setMaxSubmissionMb}
        onChangeCourseStorageGb={setMaxCourseStorageGb}
        onSaveQuotas={handleSaveQuotas}
        onDownloadBackup={(id) => void handleDownloadBackup(id)}
      />
    </div>
  );
};
