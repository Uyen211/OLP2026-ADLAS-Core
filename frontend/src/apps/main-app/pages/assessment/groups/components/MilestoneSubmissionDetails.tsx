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
import { Upload } from "lucide-react";
import type { Submission } from "../../../../../../types/assessment";

interface Props {
  courseId: string;
  assignmentId?: string;
  note?: string | null;
  submissions: Submission[];
  maxPoints: number;
}

export const MilestoneSubmissionDetails: React.FC<Props> = ({
  courseId,
  assignmentId,
  note,
  submissions,
  maxPoints,
}) => {
  const latestSub = submissions[0] || null;
  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2.5 text-xs">
      {note && (
        <div className="text-slate-600 bg-slate-50/60 p-2.5 rounded-lg">
          <strong className="text-slate-700">Chỉ dẫn cho sinh viên:</strong> {note}
        </div>
      )}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#0F2236]">Bài làm nhóm &amp; cá nhân</span>
          {courseId && assignmentId && (
            <Link
              to={`/courses/${courseId}/assignments/${assignmentId}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2236] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#173452]"
            >
              <Upload className="h-3 w-3" />
              {latestSub ? "Nộp thêm / Nộp lại" : "Chuyển sang nộp bài"}
            </Link>
          )}
        </div>
        {submissions.length === 0 ? (
          <p className="text-slate-500">Chưa có bài nộp nào cho giai đoạn này.</p>
        ) : (
          <div className="space-y-1.5">
            {submissions.map((sub) => (
              <div key={sub.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-800">
                    Phiên bản v{sub.version} {sub.project_title ? `· ${sub.project_title}` : ""}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Nộp lúc {new Date(sub.submitted_at).toLocaleString("vi-VN")}
                    {sub.my_viva_status ? ` · Viva cá nhân: ${sub.my_viva_status}` : ""}
                    {sub.git_repo_url ? ` · Git: ${sub.git_repo_url}` : ""}
                  </div>
                </div>
                <span className="font-mono font-bold text-[#0F2236]">
                  {sub.teacher_score !== null && sub.teacher_score !== undefined
                    ? `${sub.teacher_score} / ${maxPoints}`
                    : "Không có điểm"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
