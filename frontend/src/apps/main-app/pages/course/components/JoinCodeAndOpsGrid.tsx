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
import { Check, Copy, RefreshCw, Shuffle } from "lucide-react";
import { MmButton } from "../../../components/MmButton";
import { RosterExportButton } from "./RosterExportButton";

interface JoinCodeAndOpsGridProps {
  courseId: string;
  courseCode?: string;
  joinCode: string;
  copied: boolean;
  isReadOnly: boolean;
  enrollmentOpen: boolean;
  togglingEnrollment: boolean;
  totalStudents: number;
  onCopyCode: () => void;
  onOpenRegenerate: () => void;
  onToggleEnrollment: () => void;
  onOpenPartition: () => void;
}

export const JoinCodeAndOpsGrid: React.FC<JoinCodeAndOpsGridProps> = ({
  courseId,
  courseCode,
  joinCode,
  copied,
  isReadOnly,
  enrollmentOpen,
  togglingEnrollment,
  totalStudents,
  onCopyCode,
  onOpenRegenerate,
  onToggleEnrollment,
  onOpenPartition,
}) => {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7 notebook-sheet-solar relative overflow-hidden bg-white p-6 shadow-md border-2 border-[rgba(127,187,221,0.6)]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F58B05]" />
              <p className="font-mm-ui text-xs font-bold uppercase tracking-wider text-[#4A5F75]">
                Mã Vào Lớp Chính Thức (Join Code)
              </p>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <span className="font-mm-data text-4xl font-black leading-none tracking-[0.25em] text-[#0F2236] bg-[#F5FBFD] px-4 py-2 rounded-2xl border-2 border-[#C4E9F2]">
                {joinCode || "------"}
              </span>
              {joinCode && (
                <button
                  type="button"
                  onClick={onCopyCode}
                  className="btn-tactile btn-amber-solar flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black shadow"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? "Đã chép" : "Sao chép"}</span>
                </button>
              )}
            </div>
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenRegenerate}
              className="btn-tactile flex items-center gap-1.5 rounded-xl border border-[#C4E9F2] bg-[#F5FBFD] px-3 py-2 text-xs font-bold text-[#0F2236] hover:bg-[#EAF6FA]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#F58B05]" />
              <span>Cấp mã mới</span>
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[rgba(15,34,54,0.06)] pt-4">
          <div>
            <span className="font-mm-ui text-sm font-bold text-[#0F2236]">
              Cho phép sinh viên tự vào lớp bằng mã
            </span>
            <p className="text-xs text-[#4A5F75]">
              {enrollmentOpen ? "Đang mở nhận sinh viên" : "Đang khóa ghi danh"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enrollmentOpen}
            disabled={isReadOnly || togglingEnrollment}
            onClick={onToggleEnrollment}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              enrollmentOpen ? "bg-[#F58B05]" : "bg-[#CBD5E1]"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                enrollmentOpen ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      <div className="notebook-sheet-solar flex flex-col justify-between lg:col-span-5 bg-white p-6 shadow-md border-2 border-[rgba(127,187,221,0.6)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFC22F]" />
            <h3 className="font-mm-display text-base font-black text-[#0F2236]">
              Quản Trị Sĩ Số &amp; Dữ Liệu Lớp
            </h3>
          </div>
          <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
            Sinh viên tự đăng ký tài khoản và nhập mã Join Code để vào lớp.
          </p>
          <p className="mt-2 font-mm-ui text-sm text-mm-text-secondary">
            Tổng số đã ghi danh:{" "}
            <span className="font-mm-data font-bold text-mm-heading">{totalStudents} sinh viên</span>
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <RosterExportButton courseId={courseId} courseCode={courseCode} />
          <MmButton
            variant="secondary"
            disabled={isReadOnly || totalStudents === 0}
            onClick={onOpenPartition}
          >
            <Shuffle className="h-4 w-4" />
            <span>Phân nhóm ngẫu nhiên</span>
          </MmButton>
        </div>
      </div>
    </div>
  );
};
