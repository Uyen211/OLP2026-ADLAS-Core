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

import React from "react";
import { AlertTriangle, HardDrive, Layers, RotateCw, Trash2 } from "lucide-react";
import type {
  DatabaseSchemaStats,
  OrphanedFilesScanResponse,
  StorageBucketStats,
  VectorIndexStatus,
} from "../../../types/storage";

interface StorageSchemasBucketsPanelProps {
  schemas: DatabaseSchemaStats[];
  vectorStatus: VectorIndexStatus | null;
  buckets: StorageBucketStats[];
  orphanedScan: OrphanedFilesScanResponse | null;
  isReindexing: boolean;
  isPurgingOrphaned: boolean;
  onReindex: () => void;
  onPurgeOrphaned: () => void;
}

export const StorageSchemasBucketsPanel: React.FC<StorageSchemasBucketsPanelProps> = ({
  schemas,
  vectorStatus,
  buckets,
  orphanedScan,
  isReindexing,
  isPurgingOrphaned,
  onReindex,
  onPurgeOrphaned,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Thống kê Multi-Schema PostgreSQL</h3>
            </div>
            <span className="text-xs font-mono text-slate-500">Cô lập ACID</span>
          </div>

          <div className="mt-4 divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {schemas.map((s) => (
              <div key={s.schema_name} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs font-bold text-slate-900">{s.schema_name}</span>
                  <p className="text-[11px] text-slate-500 truncate max-w-xs">{s.description}</p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-semibold text-slate-800">{s.size_mb} MB</span>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {s.table_count} bảng | {s.record_count.toLocaleString("vi-VN")} dòng
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-800">Chỉ mục Vector pgvector HNSW</p>
              <p className="text-[11px] text-slate-500">
                {vectorStatus?.index_exists
                  ? `${vectorStatus.indexed_vectors_count.toLocaleString("vi-VN")} vector · HNSW m=${vectorStatus.m_parameter}, ef=${vectorStatus.ef_construction}`
                  : "Không tìm thấy chỉ mục HNSW trong PostgreSQL."}
              </p>
            </div>
            <button
              type="button"
              disabled={isReindexing || !vectorStatus?.index_exists}
              onClick={onReindex}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-pill shadow-sm transition-colors disabled:opacity-50"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isReindexing ? "animate-spin text-blue-600" : ""}`} />
              {isReindexing ? "Đang lập lại..." : "Lập lại chỉ mục HNSW"}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Bucket Lưu trữ Đối tượng (MinIO / S3)</h3>
            </div>
            <button
              type="button"
              disabled={isPurgingOrphaned || !orphanedScan || orphanedScan.total_orphaned_files === 0}
              onClick={onPurgeOrphaned}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-pill shadow-sm transition-colors disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Dọn tệp mồ côi ({orphanedScan?.total_orphaned_files || 0})
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {buckets.map((b) => (
              <div key={b.bucket_name} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-mono text-xs font-bold text-slate-900">{b.bucket_name}</span>
                  <span className="font-mono text-xs font-medium text-slate-600">
                    {(b.size_mb / 1024).toFixed(2)} GB · {b.object_count.toLocaleString("vi-VN")} đối tượng
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    style={{ width: b.usage_pct == null ? "0%" : `${b.usage_pct}%` }}
                    className="h-full rounded-full bg-blue-600"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {b.description}{b.max_quota_mb == null ? " · Chưa cấu hình hạn mức bucket." : ""}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <span>
            Quy tắc BR-STORAGE-01: Bài nộp của sinh viên và bảng điểm chính thức không bao giờ bị xóa tự động. Việc dọn dẹp chỉ áp dụng cho tệp tạm không tham chiếu quá 24 giờ.
          </span>
        </div>
      </div>
    </div>
  );
};
