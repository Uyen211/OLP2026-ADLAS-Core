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
import { Download } from "lucide-react";
import { gradebookService } from "../../../../../services/gradebookService";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";

interface ExcelImportModalProps {
  open: boolean;
  courseId: string;
  busy: boolean;
  importPreview: Awaited<ReturnType<typeof gradebookService.previewImport>> | null;
  onClose: () => void;
  onSelectFile: (file: File) => void;
  onConfirm: () => void;
  onError: (msg: string) => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  open,
  courseId,
  busy,
  importPreview,
  onClose,
  onSelectFile,
  onConfirm,
  onError,
}) => (
  <MmModal
    open={open}
    title="Nhập điểm từ tệp Excel / CSV"
    subtitle="Hệ thống khớp sinh viên theo Mã sinh viên (MSSV) và giữ nguyên các cột để trống."
    onClose={onClose}
    footer={
      <>
        <MmButton variant="secondary" onClick={onClose}>
          Hủy
        </MmButton>
        <MmButton variant="brand" disabled={!importPreview?.valid_count || busy} loading={busy} onClick={onConfirm}>
          Xác nhận nhập ({importPreview?.valid_count ?? 0} ô điểm)
        </MmButton>
      </>
    }
  >
    <div className="space-y-4 text-sm">
      <div className="rounded-xl border border-[#7FBBDD] bg-[#F5FBFD] p-3.5 text-xs leading-relaxed text-[#0F2236] space-y-1.5">
        <p className="font-bold">Hướng dẫn nhập điểm nhanh:</p>
        <p>1. Tải tệp Excel mẫu (đã điền sẵn <strong>Mã sinh viên</strong> và <strong>Họ và tên</strong> của lớp).</p>
        <p>2. Nhập điểm vào các cột bạn cần cập nhật (ô để trống sẽ giữ nguyên điểm cũ).</p>
        <p>3. Tải tệp <code>.xlsx</code> hoặc <code>.csv</code> lên bên dưới để xem trước kết quả trước khi lưu.</p>
        <div className="pt-1">
          <MmButton
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => {
              void gradebookService
                .downloadImportTemplate(courseId, `mau-nhap-diem-${courseId}.xlsx`)
                .catch((e) => onError(e instanceof Error ? e.message : "Không thể tải tệp Excel mẫu."));
            }}
          >
            <Download size={14} /> Tải tệp Excel mẫu của lớp
          </MmButton>
        </div>
      </div>
      <input
        type="file"
        accept=".xlsx,.csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectFile(file);
        }}
        className="block w-full rounded-lg border border-mm-border bg-white p-2 text-sm"
      />
      {importPreview && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold">
              Tổng dòng: {importPreview.total_rows}
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
              Hợp lệ: {importPreview.valid_count} ô điểm
            </span>
            <span className="rounded-full bg-rose-50 px-3 py-1 font-semibold text-rose-700">
              Lỗi: {importPreview.error_count}
            </span>
          </div>
          {importPreview.errors.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-1">
              {importPreview.errors.map((err, idx) => (
                <p key={idx}>Dòng {err.row}: {err.message}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  </MmModal>
);
