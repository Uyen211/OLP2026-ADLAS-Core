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
import { Clock, FileCheck, FolderGit2, Plus, Send, Settings, Users } from "lucide-react";
import type { AssignmentSummaryItem } from "../../../../../types/assessment";
import type { QuizSummaryResponse } from "../../../../../types/examination";

interface CourseAssignmentsHubProps {
  courseId: string;
  assignments: AssignmentSummaryItem[];
  quizzes: QuizSummaryResponse[];
  hubFilter: "ALL" | "ASSIGNMENT" | "QUIZ";
  canEdit: boolean;
  isInstructor: boolean;
  publishingAssignmentId: string | null;
  onChangeFilter: (f: "ALL" | "ASSIGNMENT" | "QUIZ") => void;
  onOpenCreateAssignment: () => void;
  onEditAssignment?: (assignmentId: string) => void;
  onPublishAssignment: (assignmentId: string) => void;
}

export const CourseAssignmentsHub: React.FC<CourseAssignmentsHubProps> = ({
  courseId,
  assignments,
  quizzes,
  hubFilter,
  canEdit,
  isInstructor,
  publishingAssignmentId,
  onChangeFilter,
  onOpenCreateAssignment,
  onEditAssignment,
  onPublishAssignment,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A5F75] uppercase tracking-wider">Tổng số mục</span>
            <span className="p-2 rounded-lg bg-[#EAF6FA] text-[#0F2236]">
              <FolderGit2 className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">
            {assignments.length + quizzes.length}
          </div>
          <p className="mt-1 text-xs text-[#4A5F75]">
            {assignments.length} bài tập &middot; {quizzes.length} bài kiểm tra
          </p>
        </div>

        <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#B45309] uppercase tracking-wider">Đang mở</span>
            <span className="p-2 rounded-lg bg-[#FFFBEB] text-[#B45309]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">
            {assignments.filter((a) => a.is_published && new Date(a.due_date) > new Date()).length}
          </div>
          <p className="mt-1 text-xs text-[#B45309]">Chưa đến hạn nộp bài</p>
        </div>

        <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#4A5F75] uppercase tracking-wider">Phiên bản bài nộp</span>
            <span className="p-2 rounded-lg bg-[#EAF6FA] text-[#0F2236]">
              <FileCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">
            {assignments.reduce((sum, a) => sum + (a.submission_count || 0), 0)}
          </div>
          <p className="mt-1 text-xs text-[#4A5F75]">Đã nộp trên toàn khóa</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[rgba(15,34,54,0.08)] pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold font-display text-[#0F2236]">
              Bảng Điều Khiển Bài Tập &amp; Kiểm Tra
            </h2>
            <p className="text-sm text-[#4A5F75] mt-1">
              Phân chia bài tập cá nhân, bài tập nhóm có mốc tiến độ và bài kiểm tra trắc nghiệm
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2.5" data-tour="assignments-create">
              <button
                type="button"
                onClick={onOpenCreateAssignment}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] font-semibold text-sm text-white bg-[#0F2236] hover:bg-[#173452] shadow-sm transition-colors"
              >
                <Plus className="h-4 w-4 text-[#F58B05]" />
                <span>Tạo bài tập</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2" data-tour="assignments-tabs">
          {(
            [
              { id: "ALL", label: `Tất cả (${assignments.length + quizzes.length})` },
              { id: "ASSIGNMENT", label: `Bài tập (${assignments.length})` },
              { id: "QUIZ", label: `Kiểm tra / Thi (${quizzes.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeFilter(tab.id)}
              className={`rounded-full px-4 py-2 font-semibold text-sm transition-colors border ${
                hubFilter === tab.id
                  ? "bg-[#0F2236] text-white border-[#0F2236] shadow-sm"
                  : "bg-[#F1F5F9] text-[#4A5F75] border-transparent hover:bg-[#EAF6FA] hover:text-[#0F2236]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {assignments.length === 0 && quizzes.length === 0 ? (
          <div data-tour="assignments-list" className="py-14 text-center">
            <FolderGit2 className="mx-auto h-12 w-12 text-[#7FBBDD] mb-3" />
            <p className="text-base text-[#4A5F75] font-medium">
              Chưa có bài tập hoặc bài kiểm tra nào trong môn học này.
            </p>
          </div>
        ) : (
          <div data-tour="assignments-list" className="grid gap-4">
            {(hubFilter === "ALL" || hubFilter === "ASSIGNMENT") &&
              assignments.map((item) => {
                const isDraft = item.is_published === false;
                const isGroup =
                  Boolean(item.is_group_assignment) ||
                  item.assignment_type === "GROUP" ||
                  item.assignment_type === "group_project";
                return (
                  <div
                    key={`asg-${item.id}`}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 transition-all hover:border-[#7FBBDD] hover:shadow-sm lg:flex-row lg:items-center"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                            isGroup
                              ? "bg-[#FFFBEB] text-[#B45309] border-[rgba(245,139,5,0.45)]"
                              : "bg-[#EAF6FA] text-[#0F2236] border-[#7FBBDD]"
                          }`}
                        >
                          {isGroup ? "Bài tập nhóm" : "Bài tập cá nhân"}
                        </span>
                        <Link
                          to={`/courses/${courseId}/assignments/${item.id}`}
                          className="font-bold text-base sm:text-lg text-[#0F2236] transition-colors hover:text-[#0284C7]"
                        >
                          {item.title}
                        </Link>
                        {isDraft && (
                          <span className="inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-medium text-[#4A5F75] border border-[rgba(15,34,54,0.12)]">
                            Bản nháp
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-[#4A5F75]">
                        <span>
                          Hạn nộp:{" "}
                          <strong className="text-[#0F2236] font-mono font-medium">
                            {new Date(item.due_date).toLocaleString("vi-VN")}
                          </strong>
                        </span>
                        <span>
                          Đã nộp:{" "}
                          <strong className="text-[#0F2236] font-mono font-medium">
                            {item.submission_count}
                          </strong>{" "}
                          phiên bản
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start lg:items-end gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {canEdit && isDraft && (
                          <button
                            type="button"
                            disabled={publishingAssignmentId === item.id}
                            onClick={() => onPublishAssignment(item.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] font-semibold text-xs bg-[#0F2236] text-white hover:bg-[#173452] transition-colors shadow-xs"
                          >
                            <Send className="h-4 w-4 text-[#F58B05]" />
                            <span>Xuất bản</span>
                          </button>
                        )}
                        {canEdit && onEditAssignment && (
                          <button
                            type="button"
                            onClick={() => onEditAssignment(item.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.15)] bg-white text-[#0F2236] hover:bg-[#F1F5F9] transition-colors shadow-xs"
                          >
                            <Settings className="h-3.5 w-3.5 text-[#4A5F75]" />
                            <span>Chỉnh sửa</span>
                          </button>
                        )}
                        <Link to={`/courses/${courseId}/assignments/${item.id}`}>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.15)] bg-[#F5FBFD] text-[#0F2236] hover:bg-[#EAF6FA] hover:border-[#7FBBDD] transition-colors shadow-xs"
                          >
                            <span>{isInstructor ? "Xem & Chấm bài" : "Mở bài tập"}</span>
                          </button>
                        </Link>
                      </div>
                      {(item.is_group_assignment || item.submission_schedule_mode === "MILESTONES") && (
                        <Link to={`/courses/${courseId}/assignments/${item.id}/groups`}>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] font-semibold text-xs border border-[#F58B05]/40 bg-[#FFFBEB] text-[#B45309] hover:bg-[#FDE68A]/40 transition-colors shadow-xs"
                          >
                            <Users className="h-4 w-4" />
                            <span>
                              {item.is_group_assignment
                                ? "Quản trị Nhóm & Mốc Tiến độ"
                                : "Quản lý Mốc tiến độ"}
                            </span>
                          </button>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}

            {(hubFilter === "ALL" || hubFilter === "QUIZ") &&
              quizzes.map((quiz) => (
                <div
                  key={`quiz-${quiz.id}`}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 transition-all hover:border-[#7FBBDD] hover:shadow-sm lg:flex-row lg:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border bg-[#F0F9FF] text-[#0369A1] border-[rgba(3,105,161,0.28)]">
                        Kiểm tra / Thi
                      </span>
                      <span className="font-bold text-base sm:text-lg text-[#0F2236]">{quiz.title}</span>
                    </div>
                    <p className="text-sm text-[#4A5F75]">
                      Thời lượng:{" "}
                      <span className="font-mono font-medium text-[#0F2236]">{quiz.time_limit_mins}</span>{" "}
                      phút &middot; Số câu hỏi:{" "}
                      <span className="font-mono font-medium text-[#0F2236]">{quiz.question_count}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2" data-tour="assignments-tabs">
                    <Link to={`/courses/${courseId}/exams`}>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.15)] bg-[#F5FBFD] text-[#0F2236] hover:bg-[#EAF6FA] hover:border-[#7FBBDD] transition-colors shadow-xs"
                      >
                        {isInstructor ? "Quản lý bài thi" : "Làm bài thi"}
                      </button>
                    </Link>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};
