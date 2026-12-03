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
import { Link } from "react-router-dom";
import { LockKeyhole, RefreshCw, Upload } from "lucide-react";
import type { GradebookPageData } from "../../../../../types/gradebook";
import { MmButton } from "../../../components/MmButton";

interface GradebookToolbarProps {
  courseName?: string;
  isAdmin: boolean;
  isLocked: boolean;
  busy: boolean;
  data: GradebookPageData | null;
  onOpenImport: () => void;
  onRecalculate: () => void;
  onOpenLock: () => void;
  onOpenUnlock: () => void;
}

export const GradebookToolbar: React.FC<GradebookToolbarProps> = ({
  courseName,
  isAdmin,
  isLocked,
  busy,
  data,
  onOpenImport,
  onRecalculate,
  onOpenLock,
  onOpenUnlock,
}) => (
  <header className="flex flex-col justify-between gap-4 border-b border-mm-border pb-5 md:flex-row md:items-end">
    <div>
      <p className="mb-1 text-sm font-semibold text-[#7A4100]">
        SỔ ĐIỂM &amp; BÁO CÁO · {courseName ?? "Đang tải môn học…"}
      </p>
      <h1 className="font-mm-display text-3xl font-semibold tracking-tight text-[#0F2236]">
        Sổ điểm &amp; Đánh giá
      </h1>
      <p className="mt-2 max-w-[68ch] text-sm leading-6 text-mm-text-secondary">
        Cấu hình trọng số 4 nhóm điểm, theo dõi tỷ lệ thành phần và quản lý điểm tổng kết của từng sinh viên.
        Điểm được hiển thị trực tiếp cho sinh viên ngay khi lưu.
      </p>
    </div>
    <div className="flex flex-wrap gap-2">
      {isAdmin && (
        <Link to="/admin/gradebook-unlocks">
          <MmButton variant="secondary">Hàng chờ mở khóa</MmButton>
        </Link>
      )}
      {!isLocked && (
        <MmButton
          variant="secondary"
          title="Tải file mẫu và nhập điểm từ Excel hoặc CSV theo Mã sinh viên"
          onClick={onOpenImport}
        >
          <Upload size={16} /> Nhập điểm (Excel/CSV)
        </MmButton>
      )}
      <MmButton
        variant="secondary"
        onClick={onRecalculate}
        disabled={busy || isLocked}
        title="Tính lại điểm tổng kết"
        aria-label="Tính lại điểm tổng kết"
      >
        <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
      </MmButton>
      {isLocked ? (
        <MmButton variant="secondary" onClick={onOpenUnlock}>
          <LockKeyhole size={16} /> Sổ đã khóa · yêu cầu mở
        </MmButton>
      ) : (
        <MmButton
          variant="brand"
          disabled={
            busy ||
            !data?.is_ready ||
            !data?.students.length ||
            data.students.some((student) => student.is_provisional)
          }
          onClick={onOpenLock}
        >
          <LockKeyhole size={16} /> Khóa niêm phong
        </MmButton>
      )}
    </div>
  </header>
);
