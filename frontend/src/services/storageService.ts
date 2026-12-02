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

import { httpRequest } from "../core/api/httpClient";
import {
  BackupHistoryItem,
  DatabaseSchemaStats,
  GlobalQuotaConfig,
  GlobalQuotaUpdatePayload,
  OrphanedFilesScanResponse,
  StorageBucketStats,
  VectorIndexStatus,
} from "../types/storage";

export class StorageService {
  static getDatabaseSchemas(): Promise<DatabaseSchemaStats[]> {
    return httpRequest<DatabaseSchemaStats[]>("/system/database/schemas");
  }

  static getVectorIndexStatus(): Promise<VectorIndexStatus> {
    return httpRequest<VectorIndexStatus>("/system/database/vector-index");
  }

  static reindexVector(): Promise<VectorIndexStatus> {
    return httpRequest<VectorIndexStatus>("/system/database/reindex", {
      method: "POST",
    });
  }

  static getStorageBuckets(): Promise<StorageBucketStats[]> {
    return httpRequest<StorageBucketStats[]>("/system/storage/buckets");
  }

  static scanOrphanedFiles(): Promise<OrphanedFilesScanResponse> {
    return httpRequest<OrphanedFilesScanResponse>("/system/storage/orphaned-files");
  }

  static cleanupOrphanedFiles(): Promise<{
    cleaned_count: number;
    freed_mb: number;
    message: string;
  }> {
    return httpRequest("/system/storage/cleanup-orphaned", {
      method: "POST",
    });
  }

  static getGlobalQuotas(): Promise<GlobalQuotaConfig> {
    return httpRequest<GlobalQuotaConfig>("/system/storage/quotas");
  }

  static updateGlobalQuotas(payload: GlobalQuotaUpdatePayload): Promise<GlobalQuotaConfig> {
    return httpRequest<GlobalQuotaConfig>("/system/storage/quotas", {
      method: "PUT",
      body: payload,
    });
  }

  static triggerBackup(): Promise<{
    backup_id: string;
    backup_name: string;
    file_size_bytes: number;
    status: string;
  }> {
    return httpRequest("/system/database/backup", {
      method: "POST",
    });
  }

  static getBackupHistory(): Promise<BackupHistoryItem[]> {
    return httpRequest<BackupHistoryItem[]>("/system/database/backups");
  }

  static async getBackupDownloadUrl(backupId: string): Promise<string> {
    const body = await httpRequest<{ url: string }>(
      `/system/database/backups/${encodeURIComponent(backupId)}/download`
    );
    return body.url;
  }
}
