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
import { clsx } from "clsx";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import type { AssignmentDetail, MilestoneResponse, Submission } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";

interface AssignmentSidebarCardsProps {
  assignment: AssignmentDetail;
  vivaCardVisible: boolean;
  latestSubmission?: Submission;
  latestSubmissionMilestone?: MilestoneResponse;
  deadlineStatus?: { isPastDue: boolean; text: string } | null;
  onEnterViva: (submissionId: string) => void;
}

export const AssignmentSidebarCards: React.FC<AssignmentSidebarCardsProps> = ({
  assignment,
  vivaCardVisible,
  latestSubmission,
  latestSubmissionMilestone,
  deadlineStatus,
  onEnterViva,
}) => {
  return (
    <>
      {vivaCardVisible && (
        <div className="rounded-2xl border border-[#dbeafe] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mm-blue-primary">
            <ShieldCheck className="h-4 w-4" />
            <span>Phòng Vấn Đáp Cô Lập</span>
          </div>
          <h3 className="mt-2 font-mm-display text-lg font-bold text-mm-dark">Bảo Vệ Viva Sandbox</h3>
          <p className="mt-1 text-xs text-[#6b7280] leading-relaxed">
            Hệ thống AI sẽ đặt{" "}
            {latestSubmissionMilestone?.viva_question_count || assignment.viva_question_count || 3} câu hỏi
            phản biện riêng cho mỗi thành viên, độ khó{" "}
            {latestSubmissionMilestone?.viva_difficulty || assignment.viva_difficulty || "MEDIUM"}.
          </p>

          {latestSubmission ? (
            <div className="mt-5 space-y-3 border-t border-[#f3f4f6] pt-4">
              <div className="text-xs">
                <span className="text-[#6b7280]">Đề tài đã nộp:</span>
                <p className="font-semibold text-mm-dark line-clamp-2 mt-0.5">
                  {latestSubmission.project_title || assignment.title}
                </p>
                <p className="text-[11px] text-[#9ca3af] font-mm-mono mt-0.5">
                  Phiên bản v{latestSubmission.version} •{" "}
                  {new Date(latestSubmission.submitted_at).toLocaleTimeString("vi-VN")}
                </p>
              </div>

              {latestSubmission.my_viva_status === "COMPLETED" ||
              latestSubmission.my_viva_status === "EXPIRED" ||
              latestSubmission.status === "VIVA_COMPLETED" ||
              latestSubmission.status === "GRADED" ? (
                <div className="flex items-center justify-center gap-2 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-2.5 text-xs font-semibold text-[#047857]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Đã hoàn tất vấn đáp Viva (v{latestSubmission.version})</span>
                </div>
              ) : (
                <MmButton
                  variant="brand"
                  size="md"
                  fullWidth
                  onClick={() => onEnterViva(latestSubmission.id)}
                  className="rounded-full shadow-sm"
                >
                  <span>Vào Phòng Vấn Đáp Viva</span>
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </MmButton>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-gray-50 p-3 text-center text-xs text-[#6b7280]">
              Vui lòng nộp bài tập trước khi kích hoạt phòng thi Viva Sandbox.
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs space-y-4">
        <h3 className="font-mm-display text-sm font-bold text-mm-dark border-b border-[#f3f4f6] pb-3">
          Quy chế nộp bài &amp; Hạn chót
        </h3>

        <div className="space-y-3 text-xs">
          <div>
            <span className="text-[#6b7280]">Hạn chót nộp (Due Date):</span>
            <p className="font-mm-mono font-semibold text-mm-dark mt-0.5">
              {new Date(assignment.due_date).toLocaleString("vi-VN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
            <p className={clsx("mt-0.5 font-medium", deadlineStatus?.isPastDue ? "text-amber-600" : "text-[#15803d]")}>
              {deadlineStatus?.text}
            </p>
          </div>

          {assignment.until_date && (
            <div className="border-t border-[#f3f4f6] pt-3">
              <span className="text-[#6b7280]">Hạn cắt nộp trễ (Until Date):</span>
              <p className="font-mm-mono font-semibold text-mm-dark mt-0.5">
                {new Date(assignment.until_date).toLocaleString("vi-VN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </div>
          )}

          <div className="border-t border-[#f3f4f6] pt-3">
            <span className="text-[#6b7280]">Quy định nộp trễ (BR-11):</span>
            <p className="font-medium text-mm-dark mt-0.5">
              Trừ {assignment.late_penalty_percent}% điểm tối đa / mỗi ngày nộp muộn
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
