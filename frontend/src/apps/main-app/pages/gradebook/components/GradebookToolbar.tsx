// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { Link } from "react-router-dom";
import { LockKeyhole, RefreshCw, Settings2, ShieldCheck, Upload } from "lucide-react";
import { FrostedPageHeader } from "../../../../../components/layouts";
import { Badge, Button } from "../../../../../components/ui";
import type { GradebookPageData } from "../../../../../types/gradebook";

interface GradebookToolbarProps {
  courseName?: string;
  isAdmin: boolean;
  isLocked: boolean;
  busy: boolean;
  data: GradebookPageData | null;
  onOpenConfig: () => void;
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
  onOpenConfig,
  onOpenImport,
  onRecalculate,
  onOpenLock,
  onOpenUnlock,
}) => (
  <FrostedPageHeader
    title="Sổ điểm tổng hợp môn học"
    description={
      courseName
        ? `Học phần: ${courseName} · Chấm điểm trực tiếp trên ma trận, đối soát minh chứng và khóa sổ cuối kỳ.`
        : "Chấm điểm trực tiếp trên ma trận, đối soát minh chứng và khóa sổ cuối kỳ."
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
            onClick={onOpenConfig}
            leftIcon={<Settings2 className="w-4 h-4" />}
          >
            Cấu hình trọng số
          </Button>
        )}
        <span className="inline-flex items-center gap-2" data-tour="gradebook-actions">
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
        {!isLocked && (
          <Button
            variant="outline"
            size="sm"
            title="Tải file mẫu và nhập điểm từ Excel hoặc CSV theo Mã sinh viên"
            onClick={onOpenImport}
            leftIcon={<Upload className="w-4 h-4" />}
          >
            Nhập Excel…
          </Button>
        )}
        </span>
        <span data-tour="gradebook-lock">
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
        </span>
      </div>
    }
  />
);
