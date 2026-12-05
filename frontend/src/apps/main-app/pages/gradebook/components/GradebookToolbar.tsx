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
import { LockKeyhole, RefreshCw, ShieldCheck, Upload } from "lucide-react";
import { FrostedPageHeader } from "../../../../../components/layouts";
import { Badge, Button } from "../../../../../components/ui";
import type { GradebookPageData } from "../../../../../types/gradebook";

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
  <FrostedPageHeader
    title="Sổ điểm & Đánh giá"
    description={
      courseName
        ? `Học phần: ${courseName} · Cấu hình trọng số 4 nhóm điểm, theo dõi tỷ lệ thành phần và quản lý điểm tổng kết.`
        : "Cấu hình trọng số 4 nhóm điểm, theo dõi tỷ lệ thành phần và quản lý điểm tổng kết của từng sinh viên."
    }
    badge={
      <Badge
        variant={isLocked ? "warning" : "success"}
        icon={isLocked ? <LockKeyhole className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
      >
        {isLocked ? "Đã niêm phong" : "Đang mở nhập điểm"}
      </Badge>
    }
    actions={
      <div className="flex flex-wrap items-center gap-2">
        {isAdmin && (
          <Link to="/admin/gradebook-unlocks">
            <Button variant="outline" size="sm">
              Hàng chờ mở khóa
            </Button>
          </Link>
        )}
        {!isLocked && (
          <Button
            variant="outline"
            size="sm"
            title="Tải file mẫu và nhập điểm từ Excel hoặc CSV theo Mã sinh viên"
            onClick={onOpenImport}
            leftIcon={<Upload className="w-4 h-4" />}
          >
            Nhập điểm (Excel/CSV)
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={onRecalculate}
          disabled={busy || isLocked}
          title="Tính lại điểm tổng kết"
          aria-label="Tính lại điểm tổng kết"
          leftIcon={<RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />}
        >
          Tính lại
        </Button>
        {isLocked ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenUnlock}
            leftIcon={<LockKeyhole className="w-4 h-4" />}
          >
            Sổ đã khóa · Yêu cầu mở
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            disabled={
              busy ||
              !data?.is_ready ||
              !data?.students.length ||
              data.students.some((student) => student.is_provisional)
            }
            onClick={onOpenLock}
            leftIcon={<LockKeyhole className="w-4 h-4" />}
          >
            Khóa niêm phong
          </Button>
        )}
      </div>
    }
  />
);
