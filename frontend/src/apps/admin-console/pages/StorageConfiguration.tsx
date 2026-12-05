// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  DownloadCloud,
  RefreshCw,
} from "lucide-react";
import { FrostedPageHeader } from "../../../components/layouts";
import {
  Badge,
  Button,
  CometProgressBar,
  ConfirmDialog,
  GlassSurfaceCard,
} from "../../../components/ui";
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
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [confirmBackupOpen, setConfirmBackupOpen] = useState(false);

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
    setIsPurgingOrphaned(true);
    try {
      const res = await StorageService.cleanupOrphanedFiles();
      showNotification("success", res.message);
      setConfirmPurgeOpen(false);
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
    setIsCreatingBackup(true);
    try {
      await StorageService.triggerBackup();
      showNotification("success", "Đã tạo bản sao lưu thành công và lưu trữ trên kho đối tượng.");
      setConfirmBackupOpen(false);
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

  const totalTrackedMb = databaseSizeMb + objectStorageSizeMb;
  const dbSharePct = totalTrackedMb > 0 ? Math.round((databaseSizeMb / totalTrackedMb) * 100) : 0;

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Quản trị Lưu trữ & Sao lưu Dữ liệu"
        description="Giám sát PostgreSQL, chỉ mục vector pgvector HNSW, kho đối tượng S3/MinIO và sao lưu dữ liệu."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadAllStorageData()}
              loading={isLoading}
              leftIcon={<RefreshCw className="w-4 h-4 text-[#0284C7]" />}
            >
              Làm mới
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isCreatingBackup}
              onClick={() => setConfirmBackupOpen(true)}
              leftIcon={<DownloadCloud className="w-4 h-4" />}
            >
              Tạo bản sao lưu ngay...
            </Button>
          </>
        }
      />

      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-3 p-4 rounded-[14px] border text-sm ${
            notification.type === "success"
              ? "bg-[#ECFDF5]/92 border-[#A7F3D0] text-[#1E5B42]"
              : "bg-[#FFF1F2]/92 border-[#FECDD3] text-[#9F1239]"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#2E7D5B]" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-[#C83246]" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      <GlassSurfaceCard variant="glass" padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Dung lượng đang theo dõi từ Database &amp; Object Storage
            </span>
            <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
              <span className="font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">
                {schemas.length || buckets.length
                  ? `${(totalTrackedMb / 1024).toFixed(2)} GB`
                  : "—"}
              </span>
              <span className="text-xs text-[#64748B] font-mono">
                Tổng hợp từ nguồn đã kết nối; chưa bao gồm quota ổ đĩa host.
              </span>
            </div>
          </div>
          <Badge variant={schemas.length && buckets.length ? "success" : "neutral"}>
            {schemas.length && buckets.length ? "Số liệu trực tiếp" : "Đang tải / Chưa có dữ liệu"}
          </Badge>
        </div>

        <CometProgressBar value={dbSharePct} label={`Tỉ trọng PostgreSQL (${dbSharePct}%)`} showPercent size="md" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="rounded-[12px] bg-white/80 border border-[rgba(15,23,42,0.08)] p-3 text-[#334155]">
            PostgreSQL: <strong className="font-numeric text-[#0F172A] tabular-nums">{(databaseSizeMb / 1024).toFixed(2)} GB</strong>
          </div>
          <div className="rounded-[12px] bg-white/80 border border-[rgba(15,23,42,0.08)] p-3 text-[#334155]">
            S3 / MinIO Objects: <strong className="font-numeric text-[#0F172A] tabular-nums">{(objectStorageSizeMb / 1024).toFixed(2)} GB</strong>
          </div>
        </div>
      </GlassSurfaceCard>

      <StorageSchemasBucketsPanel
        schemas={schemas}
        vectorStatus={vectorStatus}
        buckets={buckets}
        orphanedScan={orphanedScan}
        isReindexing={isReindexing}
        isPurgingOrphaned={isPurgingOrphaned}
        onReindex={() => void handleReindex()}
        onPurgeOrphaned={() => setConfirmPurgeOpen(true)}
      />

      <StorageQuotasBackupPanel
        maxSlideMb={maxSlideMb}
        maxVideoMb={maxVideoMb}
        maxSubmissionMb={maxSubmissionMb}
        maxCourseStorageGb={maxCourseStorageGb}
        warningThresholdPct={warningThresholdPct}
        isSavingQuotas={isSavingQuotas}
        backups={backups}
        onChangeSlideMb={setMaxSlideMb}
        onChangeVideoMb={setMaxVideoMb}
        onChangeSubmissionMb={setMaxSubmissionMb}
        onChangeCourseStorageGb={setMaxCourseStorageGb}
        onChangeWarningThresholdPct={setWarningThresholdPct}
        onSaveQuotas={handleSaveQuotas}
        onDownloadBackup={(id) => void handleDownloadBackup(id)}
      />

      <ConfirmDialog
        isOpen={confirmPurgeOpen}
        onClose={() => !isPurgingOrphaned && setConfirmPurgeOpen(false)}
        onConfirm={handlePurgeOrphaned}
        title="Dọn tệp tạm không còn tham chiếu?"
        description={
          orphanedScan
            ? `Dọn ${orphanedScan.total_orphaned_files} tệp tạm không còn tham chiếu (${orphanedScan.total_size_mb} MB)? Bài nộp sinh viên luôn được bảo vệ (BR-STORAGE-01).`
            : ""
        }
        confirmLabel="Dọn tệp tạm"
        variant="danger"
        loading={isPurgingOrphaned}
      />

      <ConfirmDialog
        isOpen={confirmBackupOpen}
        onClose={() => !isCreatingBackup && setConfirmBackupOpen(false)}
        onConfirm={handleTriggerBackup}
        title="Tạo bản sao lưu ngay?"
        description="Xác nhận tạo bản sao lưu toàn bộ cơ sở dữ liệu và sổ điểm ngay lúc này?"
        confirmLabel="Tạo sao lưu"
        variant="primary"
        loading={isCreatingBackup}
      />
    </div>
  );
};
