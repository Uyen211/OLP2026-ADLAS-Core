// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { Archive, DownloadCloud, FileText, HardDrive, Save, Video } from "lucide-react";
import type { BackupHistoryItem } from "../../../types/storage";
import { Badge } from "../../../components/ui/Badge";

interface StorageQuotasBackupPanelProps {
  maxSlideMb: number;
  maxVideoMb: number;
  maxSubmissionMb: number;
  maxCourseStorageGb: number;
  warningThresholdPct: number;
  isSavingQuotas: boolean;
  backups: BackupHistoryItem[];
  onChangeSlideMb: (v: number) => void;
  onChangeVideoMb: (v: number) => void;
  onChangeSubmissionMb: (v: number) => void;
  onChangeCourseStorageGb: (v: number) => void;
  onChangeWarningThresholdPct: (v: number) => void;
  onSaveQuotas: (e: React.FormEvent) => void;
  onDownloadBackup: (backupId: string) => void;
}

export const StorageQuotasBackupPanel: React.FC<StorageQuotasBackupPanelProps> = ({
  maxSlideMb,
  maxVideoMb,
  maxSubmissionMb,
  maxCourseStorageGb,
  warningThresholdPct,
  isSavingQuotas,
  backups,
  onChangeSlideMb,
  onChangeVideoMb,
  onChangeSubmissionMb,
  onChangeCourseStorageGb,
  onChangeWarningThresholdPct,
  onSaveQuotas,
  onDownloadBackup,
}) => {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <FileText className="w-5 h-5 text-blue-600" />
          <h3 className="font-bold text-slate-900 text-sm">Hạn mức lưu trữ toàn hệ thống (BR-STORAGE-02)</h3>
        </div>

        <form onSubmit={onSaveQuotas} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Dung lượng Slide/PDF tối đa (MB) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={5}
                  max={100}
                  required
                  value={maxSlideMb}
                  onChange={(e) => onChangeSlideMb(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Cho phép: 5 - 100 MB (Mặc định: 50 MB)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Dung lượng Video tối đa (MB) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={50}
                  max={1000}
                  required
                  value={maxVideoMb}
                  onChange={(e) => onChangeVideoMb(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Video className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Cho phép: 50 - 1000 MB (Mặc định: 500 MB)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Dung lượng bài nộp tối đa (MB) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={5}
                  max={50}
                  required
                  value={maxSubmissionMb}
                  onChange={(e) => onChangeSubmissionMb(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Archive className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Cho phép: 5 - 50 MB (Quy tắc AC-01)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Hạn mức mỗi môn học (GB) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={maxCourseStorageGb}
                  onChange={(e) => onChangeCourseStorageGb(Number(e.target.value))}
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <HardDrive className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Giới hạn theo lớp (Mặc định: 10 GB)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Ngưỡng cảnh báo (%) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={50}
                max={95}
                required
                value={warningThresholdPct}
                onChange={(e) => onChangeWarningThresholdPct(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">Cảnh báo khi đạt 50 - 95%</p>
            </div>
          </div>

          <div className="flex items-center justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={isSavingQuotas}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-pill shadow-brand transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSavingQuotas ? "Đang lưu..." : "Lưu hạn mức lưu trữ"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Bản sao lưu Cơ sở dữ liệu & Lịch sử Backup</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Bản sao lưu PostgreSQL lưu trên bucket S3; các bản hoàn tất có thể tải qua liên kết có thời hạn.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Tên bản sao lưu</th>
                <th className="px-6 py-3.5">Dung lượng</th>
                <th className="px-6 py-3.5">Thời điểm tạo</th>
                <th className="px-6 py-3.5">Người thực hiện</th>
                <th className="px-6 py-3.5">Trạng thái</th>
                <th className="px-6 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {backups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400 text-xs">
                    Chưa có bản sao lưu nào. Bấm &apos;Tạo bản sao lưu ngay&apos; để sao lưu thủ công.
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-900">
                      {b.backup_name}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-600">
                      {(b.file_size_bytes / (1024 * 1024)).toFixed(1)} MB
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500 font-mono">
                      {new Date(b.created_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {b.created_by || "Quản trị hệ thống"}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={b.status === "COMPLETED" ? "success" : "warning"}>
                        {b.status === "COMPLETED" ? "Hoàn tất" : b.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        disabled={b.status !== "COMPLETED"}
                        onClick={() => onDownloadBackup(b.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-pill transition-colors"
                      >
                        <DownloadCloud className="w-3.5 h-3.5" />
                        Tải xuống
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
