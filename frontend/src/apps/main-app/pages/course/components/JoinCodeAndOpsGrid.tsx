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
import { Check, Copy, KeyRound, RefreshCw, Users } from "lucide-react";
import { Button, GlassSurfaceCard } from "../../../../../components/ui";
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
}) => {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7" data-tour="roster-joincode">
      <GlassSurfaceCard variant="glass" padding="lg" className="h-full space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
              <p className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Mã vào lớp chính thức (Join Code)
              </p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="font-mono text-3xl sm:text-4xl font-bold leading-none tracking-[0.22em] text-[#0F172A] bg-white/90 px-4 py-2.5 rounded-[14px] border border-[rgba(2,132,199,0.2)] tabular-nums">
                {joinCode || "------"}
              </span>
              {joinCode && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onCopyCode}
                  leftIcon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                >
                  {copied ? "Đã chép" : "Sao chép"}
                </Button>
              )}
            </div>
          </div>

          {!isReadOnly && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onOpenRegenerate}
              leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#0284C7]" />}
            >
              Cấp mã mới...
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(15,23,42,0.08)] pt-4">
          <div>
            <span className="text-sm font-bold text-[#0F172A]">
              Cho phép sinh viên tự vào lớp bằng mã
            </span>
            <p className="text-xs text-[#64748B] mt-0.5">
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
              enrollmentOpen ? "bg-[#0284C7]" : "bg-[#CBD5E1]"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                enrollmentOpen ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </GlassSurfaceCard>
      </div>

      <div className="lg:col-span-5" data-tour="roster-ops">
      <GlassSurfaceCard
        variant="glass"
        padding="lg"
        className="h-full flex flex-col justify-between"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#2E7D5B]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Quản trị sĩ số &amp; dữ liệu lớp
            </h3>
          </div>
          <p className="text-sm text-[#475569] leading-relaxed">
            Sinh viên tự đăng ký tài khoản và nhập mã Join Code để vào lớp.
          </p>
          <p className="text-sm text-[#475569] pt-1">
            Tổng số đã ghi danh:{" "}
            <span className="font-numeric font-bold text-[#0F172A] tabular-nums">
              {totalStudents} sinh viên
            </span>
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <RosterExportButton courseId={courseId} courseCode={courseCode} />
        </div>
      </GlassSurfaceCard>
      </div>
    </div>
  );
};
