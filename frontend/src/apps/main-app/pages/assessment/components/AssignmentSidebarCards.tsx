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

import React from "react";
import { clsx } from "clsx";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import type { AssignmentDetail, MilestoneResponse, Submission } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";

interface AssignmentSidebarCardsProps {
  assignment: AssignmentDetail;
  vivaCardVisible: boolean;
  milestones?: MilestoneResponse[];
  submissions?: Submission[];
  latestSubmission?: Submission;
  latestSubmissionMilestone?: MilestoneResponse;
  deadlineStatus?: { isPastDue: boolean; text: string } | null;
  onEnterViva: (submissionId: string) => void;
}

export const AssignmentSidebarCards: React.FC<AssignmentSidebarCardsProps> = ({
  assignment,
  vivaCardVisible,
  milestones = [],
  submissions = [],
  latestSubmission,
  latestSubmissionMilestone,
  deadlineStatus,
  onEnterViva,
}) => {
  const isMilestoneMode = assignment.submission_schedule_mode === "MILESTONES" && milestones.length > 0;
  const vivaMilestones = isMilestoneMode
    ? milestones.filter((m) => m.is_viva_required || assignment.is_viva_required)
    : [];

  return (
    <>
      {vivaCardVisible && isMilestoneMode && vivaMilestones.length > 0 && (
        <div className="rounded-2xl border border-[#dbeafe] bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mm-blue-primary">
            <ShieldCheck className="h-4 w-4" />
            <span>Phòng vấn đáp trực tuyến</span>
          </div>
          <h3 className="font-mm-display text-lg font-bold text-mm-dark">Bảo vệ vấn đáp theo giai đoạn</h3>
          <div className="space-y-3">
            {vivaMilestones.map((m) => {
              const mLatest = submissions.find((s) => s.milestone_id === m.id);
              const isDone =
                mLatest &&
                (mLatest.my_viva_status === "COMPLETED" ||
                  mLatest.my_viva_status === "EXPIRED" ||
                  mLatest.status === "VIVA_COMPLETED" ||
                  mLatest.status === "GRADED");
              return (
                <div key={m.id} className="rounded-xl border border-slate-200 bg-[#F5FBFD] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F2236]">{m.title}</span>
                    <span className="text-[11px] text-[#4A5F75]">
                      {m.viva_question_count || assignment.viva_question_count || 3} câu ·{" "}
                      {m.viva_difficulty || assignment.viva_difficulty || "MEDIUM"}
                    </span>
                  </div>
                  {mLatest ? (
                    isDone ? (
                      <div className="flex items-center justify-center gap-2 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-xs font-semibold text-[#047857]">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Đã hoàn tất vấn đáp ({m.title} · phiên bản {mLatest.version})</span>
                      </div>
                    ) : (
                      <MmButton
                        variant="brand"
                        size="sm"
                        fullWidth
                        onClick={() => onEnterViva(mLatest.id)}
                        className="rounded-full shadow-sm"
                      >
                        <span>Vào vấn đáp — {m.title} (phiên bản {mLatest.version})</span>
                        <ArrowRight className="h-4 w-4 ml-1.5" />
                      </MmButton>
                    )
                  ) : (
                    <p className="text-[11px] text-[#6b7280]">Chưa nộp bài cho {m.title}.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {vivaCardVisible && !isMilestoneMode && (
        <div className="rounded-2xl border border-[#dbeafe] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-mm-blue-primary">
            <ShieldCheck className="h-4 w-4" />
            <span>Phòng vấn đáp trực tuyến</span>
          </div>
          <h3 className="mt-2 font-mm-display text-lg font-bold text-mm-dark">Bảo vệ vấn đáp trực tuyến</h3>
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
                  <span>Đã hoàn tất vấn đáp (phiên bản {latestSubmission.version})</span>
                </div>
              ) : (
                <MmButton
                  variant="brand"
                  size="md"
                  fullWidth
                  onClick={() => onEnterViva(latestSubmission.id)}
                  className="rounded-full shadow-sm"
                >
                  <span>Vào phòng vấn đáp</span>
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </MmButton>
              )}
            </div>
          ) : (
            <div className="mt-4 rounded-xl bg-gray-50 p-3 text-center text-xs text-[#6b7280]">
              Vui lòng nộp bài tập trước khi mở phòng vấn đáp trực tuyến.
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
            <span className="text-[#6b7280]">Ghi nhận nộp trễ:</span>
            <p className="font-medium text-mm-dark mt-0.5">
              Nộp sau Due Date vẫn được ghi nhận thời gian trễ để giảng viên đối soát (không tự trừ điểm).
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
