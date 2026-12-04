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
import { clsx } from "clsx";
import { FileCheck2, GitBranch, Lock, ShieldCheck, UploadCloud } from "lucide-react";
import type { AssignmentDetail, MilestoneResponse, PledgeStatusResponse } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";
import { SubmissionFormAiSection } from "./SubmissionFormAiSection";

export interface SubmissionFormCardProps {
  assignment: AssignmentDetail;
  pledgeStatus: PledgeStatusResponse | null;
  milestones: MilestoneResponse[];
  selectedMilestoneId: string;
  setSelectedMilestoneId: (v: string) => void;
  projectTitle: string;
  setProjectTitle: (v: string) => void;
  selectedFiles: File[];
  setSelectedFiles: React.Dispatch<React.SetStateAction<File[]>>;
  linkUrls: string[];
  setLinkUrls: React.Dispatch<React.SetStateAction<string[]>>;
  studentComments: string;
  setStudentComments: (v: string) => void;
  isUploadLocked: boolean;
  normalizedAiPolicy: string;
  selfContributionPct: number;
  setSelfContributionPct: (v: number) => void;
  selectedAiTools: string[];
  handleToolToggle: (id: string) => void;
  aiUsageDescription: string;
  setAiUsageDescription: (v: string) => void;
  isPledgeSigned: boolean;
  setIsPledgeSigned: (v: boolean) => void;
  formErrors: Record<string, string>;
  setFormErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  submitting: boolean;
  deadlineStatus: { isClosed: boolean; isPastCutoff?: boolean };
  addSelectedFiles: (files: File[]) => void;
  handleSubmit: (e: React.FormEvent) => void;
  onOpenPledgeModal: () => void;
}

export const SubmissionFormCard: React.FC<SubmissionFormCardProps> = ({
  assignment, pledgeStatus, milestones, selectedMilestoneId, setSelectedMilestoneId,
  projectTitle, setProjectTitle, selectedFiles, setSelectedFiles, linkUrls, setLinkUrls,
  studentComments, setStudentComments, isUploadLocked, normalizedAiPolicy,
  selfContributionPct, setSelfContributionPct, selectedAiTools, handleToolToggle,
  aiUsageDescription, setAiUsageDescription, isPledgeSigned, setIsPledgeSigned,
  formErrors, setFormErrors, submitting, deadlineStatus, addSelectedFiles,
  handleSubmit, onOpenPledgeModal,
}) => {
  return (
    <>
          {/* Submission Form Card */}
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 sm:p-8 shadow-xs">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#f3f4f6] pb-4">
              <div>
                <h2 className="font-mm-display text-xl font-bold text-mm-dark">
                  Khu vực nộp bài tập
                </h2>
                <p className="mt-0.5 text-xs text-[#6b7280]">
                  Gửi sản phẩm thực hiện, khai báo tên đề tài và bảng giải trình sử dụng AI
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {pledgeStatus?.signed && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-1 font-mm-ui text-xs font-medium text-[#047857]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Đã ký cam kết liêm chính học thuật</span>
                  </span>
                )}
                <span className="rounded-full border border-[#e5e7eb] bg-[#f9fafb] px-3 py-1 font-mm-mono text-xs font-medium text-[#374151]">
                  Lần nộp: v
                  {assignment.submission_schedule_mode === "MILESTONES"
                    ? (assignment.submissions?.filter((s) => s.milestone_id === selectedMilestoneId).length || 0) + 1
                    : (assignment.submissions?.length || 0) + 1}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {assignment.submission_schedule_mode === "MILESTONES" && (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                  <label htmlFor="submission-milestone" className="block text-xs font-semibold text-slate-800">Mốc nộp bài</label>
                  <select id="submission-milestone" value={selectedMilestoneId} onChange={(event) => setSelectedMilestoneId(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="">Chọn mốc nộp</option>
                    {milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.title} · {milestone.weight_percent}%</option>)}
                  </select>
                  {selectedMilestoneId && milestones.find((item) => item.id === selectedMilestoneId)?.is_viva_required && <p className="mt-2 text-xs text-sky-900">Mốc này yêu cầu Viva: {milestones.find((item) => item.id === selectedMilestoneId)?.viva_question_count || 3} câu mỗi thành viên, độ khó {milestones.find((item) => item.id === selectedMilestoneId)?.viva_difficulty || "MEDIUM"}.</p>}
                  {formErrors.milestone && <p className="mt-1 text-xs text-rose-600">{formErrors.milestone}</p>}
                </div>
              )}
              {/* Field 1: Specific Student Project / Topic Title */}
              <div>
                <label className="block text-xs font-semibold text-mm-dark uppercase tracking-wider mb-1.5">
                  Tên đề tài / Bài tập cụ thể của bạn <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={projectTitle}
                  onChange={(e) => {
                    setProjectTitle(e.target.value);
                    if (e.target.value.trim().length >= 5) {
                      setFormErrors((prev) => ({ ...prev, projectTitle: "" }));
                    }
                  }}
                  placeholder="Ví dụ: Nghiên cứu mô hình Active Learning cho bài toán trích xuất thực thể tiếng Việt..."
                  className={clsx(
                    "w-full rounded-xl border bg-white px-4 py-2.5 text-sm font-mm-ui text-mm-dark transition-colors focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20",
                    formErrors.projectTitle ? "border-rose-400" : "border-[#e5e7eb]"
                  )}
                />
                {formErrors.projectTitle ? (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.projectTitle}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#6b7280]">
                    AI sẽ dùng trực tiếp tên đề tài cụ thể này cùng mã nguồn/báo cáo của bạn để đặt câu hỏi vấn đáp Viva phù hợp.
                  </p>
                )}
              </div>

              {/* File Upload Zone (Khóa bởi AcademicIntegrityModal nếu chính sách Vàng/Đỏ chưa ký) */}
                <div>
                  {isUploadLocked ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-mm-border bg-mm-divider/45 p-8 text-center">
                      <div className="rounded-xl border border-mm-border bg-white p-3 text-mm-text-muted">
                        <Lock className="h-6 w-6" />
                      </div>
                      <div className="max-w-md space-y-1">
                        <p className="font-mm-mid text-sm font-semibold text-mm-heading">
                          Khu vực tải tệp đang tạm khóa theo quy chế Liêm chính Học thuật
                        </p>
                        <p className="font-mm-ui text-xs leading-relaxed text-mm-text-secondary">
                          Bài tập áp dụng chính sách AI mức{" "}
                          {normalizedAiPolicy === "RED" ? "Đỏ (Cấm sử dụng AI)" : "Vàng (Giới hạn có kiểm soát)"}. Bạn cần đọc 3 điều khoản và ký cam kết liêm chính để mở khóa vùng kéo-thả tệp.
                        </p>
                      </div>
                      <MmButton
                        type="button"
                        variant="brand"
                        size="md"
                        onClick={() => onOpenPledgeModal()}
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Bắt đầu nộp bài &amp; Ký cam kết liêm chính</span>
                      </MmButton>
                    </div>
                  ) : (
                  <>
                  <div
                    className={clsx(
                      "relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all",
                      formErrors.file
                        ? "border-rose-400 bg-rose-50/20"
                        : "border-[#e5e7eb] hover:border-mm-blue-primary/60 bg-[#fafafa]"
                    )}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      addSelectedFiles(Array.from(event.dataTransfer.files));
                    }}
                  >
                    <input
                      type="file"
                      id="assignment-file-input"
                      multiple
                      accept={assignment.allowed_extensions.split(",").map((extension) => extension.trim()).join(",")}
                      className="hidden"
                      onChange={(e) => {
                        addSelectedFiles(Array.from(e.target.files || []));
                        e.currentTarget.value = "";
                      }}
                    />
                    <div className="rounded-xl bg-white p-3 shadow-xs border border-[#e5e7eb] text-mm-blue-primary">
                      <UploadCloud className="h-6 w-6" />
                    </div>
                    <div className="mt-3">
                        <label
                          htmlFor="assignment-file-input"
                          className="cursor-pointer font-mm-ui text-sm font-medium text-mm-blue-primary hover:underline"
                        >
                          Chọn hoặc kéo thả một hay nhiều tệp
                        </label>
                        <p className="mt-1 text-xs text-[#9ca3af]">
                          Định dạng: {assignment.allowed_extensions} · Tổng dung lượng tối đa {assignment.max_file_size_mb} MB
                        </p>
                    </div>
                  </div>
                  {selectedFiles.length > 0 && (
                    <ul className="mt-3 divide-y divide-mm-border rounded-xl border border-mm-border bg-white text-left">
                      {selectedFiles.map((file, index) => (
                        <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center justify-between gap-4 px-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate font-mm-ui text-sm font-medium text-mm-heading">{file.name}</p>
                            <p className="text-xs text-mm-text-secondary">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </div>
                          <button type="button" onClick={() => setSelectedFiles((items) => items.filter((_, i) => i !== index))} className="shrink-0 text-xs font-semibold text-rose-700 hover:underline">
                            Xóa
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  </>
                  )}
                  {formErrors.file && (
                    <p className="mt-1.5 text-xs text-rose-600">{formErrors.file}</p>
                  )}
                </div>

              <div className="space-y-3 rounded-2xl border border-mm-border bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-mm-text-secondary">
                    Liên kết bài nộp
                  </label>
                  <button type="button" onClick={() => setLinkUrls((items) => [...items, ""])} className="text-xs font-semibold text-mm-blue-primary hover:underline">
                    + Thêm liên kết
                  </button>
                </div>
                {linkUrls.map((link, index) => (
                  <div key={`submission-link-${index}`} className="flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-mm-text-muted">
                        <GitBranch className="h-4 w-4" />
                      </div>
                      <input
                        type="url"
                        value={link}
                        onChange={(e) => setLinkUrls((items) => items.map((value, i) => i === index ? e.target.value : value))}
                        placeholder="https://github.com/organization/repository hoặc https://..."
                        className={clsx("w-full rounded-xl border bg-white py-2.5 pl-10 pr-4 text-sm font-mm-ui text-mm-dark focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20", formErrors.git ? "border-rose-400" : "border-mm-border")}
                      />
                    </div>
                    {linkUrls.length > 1 && <button type="button" onClick={() => setLinkUrls((items) => items.filter((_, i) => i !== index))} className="shrink-0 px-2 text-xs font-semibold text-rose-700 hover:underline">Xóa</button>}
                  </div>
                ))}
                <p className="text-xs text-mm-text-secondary">Liên kết GitHub công khai sẽ được chụp snapshot theo commit khi nộp bài.</p>
                {formErrors.git && <p className="text-xs text-rose-600">{formErrors.git}</p>}
              </div>

              {/* Student Comments */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b7280]">
                  Ghi chú đính kèm (Tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={studentComments}
                  onChange={(e) => setStudentComments(e.target.value)}
                  placeholder="Ghi chú thêm về phiên bản hoặc các điểm lưu ý cho giảng viên..."
                  className="w-full rounded-xl border border-[#e5e7eb] bg-white p-3 text-sm font-mm-ui text-mm-dark transition-colors focus:outline-none focus:ring-2 focus:ring-mm-blue-primary/20"
                />
              </div>

              <SubmissionFormAiSection
                normalizedAiPolicy={normalizedAiPolicy}
                selfContributionPct={selfContributionPct}
                selectedAiTools={selectedAiTools}
                aiUsageDescription={aiUsageDescription}
                formErrors={formErrors}
                onChangeSelfPct={setSelfContributionPct}
                onToggleTool={handleToolToggle}
                onChangeDescription={setAiUsageDescription}
                onClearError={(k) => setFormErrors((prev) => ({ ...prev, [k]: "" }))}
              />
              {/* Integrity Pledge Checkbox */}
              <div className="rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPledgeSigned}
                    onChange={(e) => {
                      setIsPledgeSigned(e.target.checked);
                      if (e.target.checked) setFormErrors((prev) => ({ ...prev, pledge: "" }));
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-mm-blue-primary focus:ring-mm-blue-primary"
                  />
                  <div className="text-xs text-[#374151] leading-relaxed font-mm-ui">
                    <span className="font-semibold text-mm-dark">Cam kết liêm chính học thuật:</span> Tôi xin cam đoan đây là công trình học tập do chính tôi thực hiện theo đúng các khai báo ở trên. Tôi hoàn toàn chịu trách nhiệm trước hội đồng khảo thí.
                  </div>
                </label>
                {formErrors.pledge && (
                  <p className="mt-1.5 text-xs text-rose-600">{formErrors.pledge}</p>
                )}
              </div>

              {/* Submit CTA */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <MmButton
                  type="submit"
                  variant="brand"
                  size="md"
                  loading={submitting}
                  disabled={submitting || deadlineStatus?.isPastCutoff || isUploadLocked}
                  className="rounded-full shadow-sm"
                >
                  <FileCheck2 className="h-4 w-4 mr-2" />
                  Nộp bài tập (Phiên bản v
                  {assignment.submission_schedule_mode === "MILESTONES"
                    ? (assignment.submissions?.filter((s) => s.milestone_id === selectedMilestoneId).length || 0) + 1
                    : (assignment.submissions?.length || 0) + 1}
                  )
                </MmButton>
              </div>
            </form>
          </div>
    </>
  );
};
