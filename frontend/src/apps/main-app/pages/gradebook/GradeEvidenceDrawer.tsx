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

import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  X,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Clock,
} from "lucide-react";
import type { CalculationBreakdown, StudentGrade } from "../../../../types/gradebook";
import { formatFixedScore } from "../../../../core/utils/numberFormat";

interface GradeEvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentGrade | null;
  breakdown: CalculationBreakdown | null;
  courseId: string;
}

export const GradeEvidenceDrawer: React.FC<GradeEvidenceDrawerProps> = ({
  isOpen,
  onClose,
  student,
  breakdown,
  courseId,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !student || !breakdown) return null;

  const scoreText = (val: number | string | null | undefined) =>
    formatFixedScore(val, 1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 overflow-hidden bg-black/40 flex justify-end transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-6 border-b border-[#539189]/15 flex items-start justify-between bg-[#fffdf5]">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-[#a15809]/10 text-[#a15809]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="text-xs font-bold text-[#a15809] uppercase tracking-wider">
                Hồ Sơ Minh Chứng Đánh Giá (EBAF)
              </span>
            </div>
            <h2 className="text-xl font-bold text-[#0f2236] mt-1.5">
              {student.full_name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              MSSV: <strong>{student.user_code || "—"}</strong> &middot; Email: {student.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Summary Score Card */}
          <div className="p-4 rounded-2xl border border-[#539189]/20 bg-white shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500 font-medium">Điểm tổng kết khóa học</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-extrabold text-[#0f2236]">
                  {scoreText(breakdown.total_score_10)}
                </span>
                <span className="text-sm font-semibold text-slate-400">/ 10</span>
                <span className="ml-2 rounded-full bg-[#fdefb1] px-2.5 py-0.5 text-xs font-bold text-[#a15809]">
                  {breakdown.letter_grade || "Chưa xếp loại"}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className={`inline-flex items-center gap-1 text-xs font-bold ${
                breakdown.is_provisional ? "text-amber-700" : "text-emerald-700"
              }`}>
                {breakdown.is_provisional ? (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Tạm tính (còn {breakdown.missing_columns_count} cột)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Đã chốt minh chứng</span>
                  </>
                )}
              </span>
              {breakdown.input_digest_sha256 && (
                <div className="text-[10px] text-slate-400 mt-1 font-mono truncate max-w-[200px]" title={breakdown.input_digest_sha256}>
                  SHA256: {breakdown.input_digest_sha256.slice(0, 16)}...
                </div>
              )}
            </div>
          </div>

          {/* 4 Pillar Breakdown */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-[#0f2236]">
              1. Phân bổ điểm 4 Danh mục (Categories)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {breakdown.categories.map((c) => (
                <div
                  key={c.category_key}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1"
                >
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-700 capitalize">
                      {c.category_key === "assignments" ? "Bài tập" :
                       c.category_key === "attendance" ? "Chuyên cần" :
                       c.category_key === "midterm" ? "Giữa kỳ" : "Cuối kỳ"}
                    </span>
                    <span className="text-slate-400 font-mono">{c.weight_percent}%</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <strong className="text-base text-[#0f2236]">
                      {scoreText(c.score_10)} <span className="text-xs font-normal text-slate-500">/ 10</span>
                    </strong>
                    <span className="text-[11px] font-medium text-slate-500">
                      +{formatFixedScore(c.contribution_to_total, 2, "0.00")}đ
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Group and Submission Evidence Details */}
          <div className="space-y-4">
            <h3 className="font-bold text-sm text-[#0f2236]">
              2. Chuỗi Bằng Chứng Từng Đầu Điểm (Audited Grade Evidence)
            </h3>

            {breakdown.groups.map((group) => (
              <div
                key={group.group_id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <h4 className="font-bold text-xs text-[#0f2236]">{group.group_name}</h4>
                    <span className="text-[11px] text-slate-500">
                      Trọng số: {group.weight_percent}% &middot; Đóng góp: +{formatFixedScore(group.contribution_to_total, 2, "0.00")}đ
                    </span>
                  </div>
                  <span className="text-sm font-bold text-[#a15809]">
                    {scoreText(group.score_10)} / 10
                  </span>
                </div>

                <div className="space-y-2.5">
                  {group.columns.map((col) => (
                    <div
                      key={col.column_id}
                      className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <strong className="text-slate-800 text-xs block">{col.title}</strong>
                          <span className="text-[10px] text-slate-500">
                            Loại: {col.item_type} &middot; Thang: {col.max_points}đ &middot; Tỷ trọng: {formatFixedScore(col.effective_weight_percent, 1, "0.0")}%
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold text-slate-800">
                            {col.raw_score == null ? "—" : `${col.raw_score} / ${col.max_points}`}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            Chuẩn hóa: {scoreText(col.normalized_score_10)}/10
                          </span>
                        </div>
                      </div>

                      {/* Evidence Trail details */}
                      <div className="pt-2 border-t border-slate-200/60 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                        {col.submission_id && (
                          <Link
                            to={`/courses/${courseId}/assignments/${col.item_id}/speedgrader?submissionId=${col.submission_id}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#a15809] hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Mở bài nộp trong buồng chấm</span>
                          </Link>
                        )}
                        {col.graded_at && (
                          <span className="flex items-center gap-1 text-slate-500 text-[10px]">
                            <Clock className="h-3 w-3" />
                            Chấm: {new Date(col.graded_at).toLocaleString("vi-VN")}
                          </span>
                        )}
                        {col.instructor_feedback && (
                          <p className="w-full mt-1 p-2 rounded bg-white border border-slate-200 text-[11px] text-slate-700 italic">
                            &quot;{col.instructor_feedback}&quot;
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0f2236] text-white hover:bg-slate-800 transition-all"
          >
            Đóng hồ sơ minh chứng
          </button>
        </div>
      </div>
    </div>
  );
};
