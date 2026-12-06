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

import React, { useState } from "react";
import { clsx } from "clsx";
import { Download, FileText, GitBranch, History } from "lucide-react";
import { assessmentService } from "../../../../../services/assessmentService";
import { httpDownloadBlob } from "../../../../../services/httpClient";
import type { MilestoneResponse, Submission } from "../../../../../types/assessment";
import { RepoAuditSummaryCard } from "./RepoAuditSummaryCard";
import { MarkdownRenderer } from "../../../components/MarkdownRenderer";
import { SlideOverDrawer } from "../../../../../components/ui/Drawer";

export const SubmissionHistorySection: React.FC<{
  submissions: Submission[];
  milestones?: MilestoneResponse[];
}> = ({ submissions, milestones = [] }) => {
  const [selected, setSelected] = useState<Submission | null>(null);
  const [milestoneFilter, setMilestoneFilter] = useState<string>("ALL");
  const visibleSubmissions =
    milestoneFilter === "ALL"
      ? submissions
      : submissions.filter((s) => s.milestone_id === milestoneFilter);

  return (
    <>
      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#f3f4f6] pb-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-mm-blue-primary" />
            <h3 className="font-mm-display text-sm font-bold text-mm-dark">
              Lịch sử nộp bài ({visibleSubmissions.length})
            </h3>
          </div>
          {milestones.length > 0 && (
            <select
              aria-label="Lọc lịch sử theo mốc"
              value={milestoneFilter}
              onChange={(e) => setMilestoneFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
            >
              <option value="ALL">Tất cả mốc</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>{m.title}</option>
              ))}
            </select>
          )}
        </div>

        {milestones.length > 0 && (
          <div className="mb-4 space-y-2 rounded-xl border border-[#cfe4ee] bg-[#f5fbfd] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#0f4c6e]">
              Tiến độ theo các mốc ({milestones.length})
            </p>
            <div className="space-y-1.5">
              {milestones.map((m) => {
                const mSubs = submissions.filter((s) => s.milestone_id === m.id);
                const latest = mSubs[0];
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] border border-slate-100">
                    <span className="truncate font-medium text-[#0f2236]">{m.title}</span>
                    <span className="shrink-0 font-mono text-[10px]">
                      {latest
                        ? latest.teacher_score != null
                          ? `v${latest.version} · ${latest.teacher_score}đ`
                          : `Đã nộp v${latest.version}`
                        : "Chưa nộp"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {visibleSubmissions.length > 0 ? (
          <div className="space-y-3">
            {visibleSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl border border-[#e5e7eb] p-3.5 transition-colors hover:border-gray-300"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mm-display text-xs font-bold text-mm-dark">
                    Phiên bản v{sub.version}
                  </span>
                  <span
                    className={clsx(
                      "rounded-full px-2 py-0.5 font-mm-mono text-[10px] font-semibold",
                      sub.is_late
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]"
                    )}
                  >
                    {sub.is_late ? `Trễ${sub.late_duration_text ? ` (${sub.late_duration_text})` : ""}` : "Đúng hạn"}
                  </span>
                </div>

                {sub.project_title && (
                  <p className="mt-1.5 text-xs font-medium text-mm-dark line-clamp-1">{sub.project_title}</p>
                )}

                <div className="mt-1 text-[11px] text-[#9ca3af] font-mm-mono">
                  {new Date(sub.submitted_at).toLocaleString("vi-VN")}
                </div>

                <div className="mt-2 text-xs truncate">
                  {sub.git_repo_url ? (
                    <div className="flex items-center gap-1.5 text-mm-blue-primary text-[11px]">
                      <GitBranch className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{sub.git_repo_url}</span>
                    </div>
                  ) : sub.file_url ? (
                    <div className="flex items-center gap-1.5 text-[#6b7280] text-[11px]">
                      <FileText className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">Tệp bài nộp đính kèm</span>
                    </div>
                  ) : null}
                </div>

                {sub.teacher_score != null && (
                  <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs text-emerald-900">
                    <span className="font-bold">Điểm: {sub.teacher_score}</span>
                    {sub.teacher_feedback && <p className="mt-0.5 text-[11px] line-clamp-2">{sub.teacher_feedback}</p>}
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between border-t border-[#f3f4f6] pt-2 text-[10px] text-[#6b7280]">
                  <span>Tự làm: {sub.self_contribution_pct}%</span>
                  <span className="font-medium text-mm-dark">{sub.status}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(sub)}
                  className="mt-3 min-h-10 w-full rounded-lg border border-[#cfe4ee] bg-[#f5fbfd] px-3 text-xs font-semibold text-[#0f4c6e] hover:bg-[#e8f6fc]"
                >
                  Xem hồ sơ phiên bản v{sub.version}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[#9ca3af]">Chưa có lượt nộp bài nào.</div>
        )}
      </div>

      <SlideOverDrawer
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Hồ sơ bài nộp phiên bản v${selected.version}` : "Hồ sơ bài nộp"}
        width="lg"
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-semibold text-mm-dark">Thông tin phiên bản</h3>
              <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <div><dt className="text-slate-500">Đã nộp lúc</dt><dd className="font-medium">{new Date(selected.submitted_at).toLocaleString("vi-VN")}</dd></div>
                <div><dt className="text-slate-500">Trạng thái</dt><dd className="font-medium">{selected.status}</dd></div>
                <div><dt className="text-slate-500">Hạn nộp</dt><dd className="font-medium">{selected.is_late ? `Nộp trễ${selected.late_duration_text ? ` (${selected.late_duration_text})` : ""}` : "Đúng hạn"}</dd></div>
                <div><dt className="text-slate-500">Đóng góp tự thực hiện</dt><dd className="font-medium">{selected.self_contribution_pct}%</dd></div>
              </dl>
              {selected.teacher_score != null && (
                <div className="mt-3 border-t border-slate-200 pt-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-emerald-800">
                    Điểm giảng viên chốt: {selected.teacher_score}
                  </p>
                  {selected.teacher_feedback && (
                    <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-slate-700 whitespace-pre-wrap leading-relaxed">
                      <strong>Nhận xét của giảng viên:</strong>{"\n"}
                      {selected.teacher_feedback}
                    </div>
                  )}
                </div>
              )}
              {(selected as any).repo_audit_data && (
                <div className="mt-3">
                  <RepoAuditSummaryCard audit={(selected as any).repo_audit_data} />
                </div>
              )}
              {selected.comments && (
                <p className="mt-3 whitespace-pre-wrap border-t border-slate-200 pt-3 text-xs leading-5">Ghi chú: {selected.comments}</p>
              )}
            </section>
            <section>
              <h3 className="font-semibold text-mm-dark">Tệp và liên kết đã nộp</h3>
              {selected.git_repo_url && (
                <a className="mt-2 block break-all text-sm font-medium text-blue-700 underline" href={selected.git_repo_url} target="_blank" rel="noreferrer">
                  Mở kho mã nguồn GitHub
                </a>
              )}
              {(selected.artifacts ?? []).length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {selected.artifacts?.map((artifact) => (
                    <li key={artifact.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium">{artifact.original_name || artifact.artifact_type}</span>
                        <span className="ml-2 text-slate-500">
                          {artifact.media_type || artifact.artifact_type}
                          {artifact.byte_size ? ` · ${(artifact.byte_size / 1024).toFixed(0)} KB` : ""}
                        </span>
                        {artifact.artifact_type === "LINK" && artifact.source_url && (
                          <a className="mt-1 block break-all text-blue-700 underline" href={artifact.source_url} target="_blank" rel="noreferrer">
                            {artifact.source_url}
                          </a>
                        )}
                      </div>
                      {artifact.artifact_type !== "LINK" && (
                        <button
                          type="button"
                          onClick={() =>
                            void httpDownloadBlob(
                              assessmentService.getSubmissionArtifactDownloadUrl(selected.id, artifact.id),
                              artifact.original_name || `submission-v${selected.version}`
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#cfe4ee] bg-[#f5fbfd] px-2.5 py-1.5 font-semibold text-[#0f4c6e] hover:bg-[#e8f6fc]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Tải xuống</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                !selected.git_repo_url && <p className="mt-2 text-xs text-slate-500">Phiên bản này chưa lưu thông tin tệp đính kèm.</p>
              )}
            </section>
            <section>
              <h3 className="font-semibold text-mm-dark">Bản tóm tắt đã lưu</h3>
              {selected.history_evidence?.summary_text ? (
                <div className="mt-2 rounded-lg bg-slate-50 p-3">
                  <MarkdownRenderer content={selected.history_evidence.summary_text} />
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">Phiên bản này không có bản tóm tắt AI đã lưu.</p>
              )}
            </section>
            <section>
              <h3 className="font-semibold text-mm-dark">Câu hỏi và câu trả lời Viva của bạn</h3>
              {(selected.history_evidence?.questions ?? []).length > 0 ? (
                <div className="mt-2 space-y-3">
                  {selected.history_evidence?.questions.map((question, index) => (
                    <article key={question.id || index} className="rounded-lg border border-slate-200 p-3">
                      <p className="text-xs font-semibold">
                        Câu {question.question_index || index + 1}{question.category ? ` · ${question.category}` : ""}: {question.question_text}
                      </p>
                      <p className="mt-2 whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-xs leading-5">
                        {selected.history_evidence?.answers[question.id || ""]?.answer_text || "Chưa có câu trả lời được lưu."}
                      </p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">Phiên bản này chưa có câu hỏi Viva.</p>
              )}
            </section>
          </div>
        )}
      </SlideOverDrawer>
    </>
  );
};
