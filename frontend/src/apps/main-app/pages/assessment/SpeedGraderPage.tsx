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
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle, ChevronLeft, ChevronRight, Keyboard, LoaderCircle,
  LockKeyhole, PanelLeftClose, PanelRightClose, Search, ShieldCheck, UserRound,
} from "lucide-react";
import { clsx } from "clsx";
import { FrostedPageHeader } from "../../../../components/layouts";
import { Badge, Button, GlassSurfaceCard } from "../../../../components/ui";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { ArtifactPreviewPane } from "./components/ArtifactPreviewPane";
import { RepoAuditSummaryCard } from "./components/RepoAuditSummaryCard";
import { SubmissionArtifactList } from "./components/SubmissionArtifactList";
import { UnifiedGradingPanel } from "./components/UnifiedGradingPanel";
import { draftKey, type Filter, useSpeedGrader } from "./hooks/useSpeedGrader";

export const SpeedGraderPage: React.FC = () => {
  const { courseId = "", assignmentId = "" } = useParams<{ courseId: string; assignmentId: string }>();
  const [searchParams] = useSearchParams();
  const sg = useSpeedGrader(
    courseId,
    assignmentId,
    searchParams.get("submissionId"),
    searchParams.get("milestoneId")
  );
  const [mobilePanel, setMobilePanel] = useState<1 | 2>(1);
  const [rightTab, setRightTab] = useState<"VIVA" | "GRADE">("GRADE");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [showEntityPicker, setShowEntityPicker] = useState(false);
  const isGroupAssignment = sg.submissions.some((s) => Boolean(s.group_id));

  if (sg.loading) {
    return (
      <CourseWorkspaceLayout activeSegment="assignments" breadcrumbLabel="Buồng chấm bài">
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#475569]">
          <LoaderCircle className="mr-2 h-5 w-5 animate-spin text-[#0284C7]" />
          Đang mở buồng chấm bài tập trung…
        </div>
      </CourseWorkspaceLayout>
    );
  }

  const pendingTarget = sg.submissions.find((item) => item.id === sg.pendingSubmissionId);
  const activeArtifact = sg.artifacts.find((item) => item.id === sg.selectedArtifact);

  return (
    <CourseWorkspaceLayout activeSegment="assignments" breadcrumbLabel="Buồng chấm bài">
      <div className="space-y-4">
        <FrostedPageHeader
          title="Buồng chấm bài tập trung"
          description={sg.detail?.assignment_title ? `Bài tập: ${sg.detail.assignment_title}` : "Đối chiếu bài nộp, biên bản vấn đáp và chấm điểm theo tiêu chí"}
          badge={
            <Badge variant="primary" className="tabular-nums">
              Đã chấm {sg.gradedCount}/{sg.milestoneScopedSubmissions.length}
            </Badge>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/courses/${courseId}/assignments/${assignmentId}`}>
                <Button variant="outline" size="sm">
                  Quay lại bài tập
                </Button>
              </Link>
              <Button
                variant={showEntityPicker ? "primary" : "accent"}
                size="sm"
                onClick={() => { setShowEntityPicker((v) => !v); setLeftCollapsed(false); }}
              >
                {showEntityPicker ? "Đóng danh sách" : isGroupAssignment ? "Chọn nhóm để chấm" : "Chọn sinh viên để chấm"}
              </Button>
            </div>
          }
        />

        <GlassSurfaceCard variant="glass" padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative">
                <span className="sr-only">Tìm sinh viên</span>
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  value={sg.search}
                  onChange={(e) => sg.setSearch(e.target.value)}
                  placeholder="Tìm sinh viên hoặc nhóm..."
                  className="w-44 rounded-[12px] border border-[rgba(15,23,42,0.12)] bg-white/90 py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                />
              </label>
              {sg.milestones.length > 0 && (
                <select
                  aria-label="Chọn giai đoạn chấm"
                  value={sg.milestoneFilter}
                  onChange={(e) => {
                    const nextMs = e.target.value;
                    sg.setMilestoneFilter(nextMs);
                    const firstInStage =
                      nextMs === "ALL"
                        ? sg.submissions[0]
                        : sg.submissions.find((item) => item.milestone_id === nextMs);
                    if (firstInStage && firstInStage.id !== sg.selectedId) {
                      sg.navigateTo(firstInStage.id);
                    }
                  }}
                  className="rounded-[12px] border border-[#BAE6FD] bg-[#F0F9FF]/90 px-3 py-2 text-xs font-semibold text-[#0369A1]"
                >
                  <option value="ALL">Tất cả giai đoạn</option>
                  {sg.milestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.weight_percent}%)
                    </option>
                  ))}
                </select>
              )}
              <label className="sr-only" htmlFor="sg-filter">Lọc sinh viên</label>
              <select
                id="sg-filter"
                value={sg.filter}
                onChange={(e) => sg.setFilter(e.target.value as Filter)}
                className="rounded-[12px] border border-[rgba(15,23,42,0.12)] bg-white/90 px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="ALL">Tất cả</option>
                <option value="NEEDS_GRADING">Cần chấm</option>
                <option value="GRADED">Đã chấm</option>
                <option value="REVIEW">Có cảnh báo cần rà soát</option>
              </select>
            </div>

            <div className="flex items-center gap-1 rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/80 p-1">
              <MmButton variant="secondary" size="sm" disabled={sg.selectedIndex <= 0} onClick={() => sg.changeBy(-1)} aria-label="Sinh viên trước" title="Sinh viên trước (K)">
                <ChevronLeft className="h-4 w-4" />
              </MmButton>
              <select aria-label="Chọn sinh viên" value={sg.selectedId || ""} onChange={(e) => sg.navigateTo(e.target.value)} className="max-w-52 bg-transparent px-2 text-xs font-semibold text-[#0F172A] focus:outline-none">
                {sg.selectedId && !sg.visibleSubmissions.some((item) => item.id === sg.selectedId) && sg.submissions.filter((item) => item.id === sg.selectedId).map((item) => (
                  <option key={item.id} value={item.id}>{item.group_name || item.student_name} · v{item.version}</option>
                ))}
                {sg.visibleSubmissions.map((item) => (
                  <option key={item.id} value={item.id}>{item.group_name || item.student_name} · v{item.version}</option>
                ))}
              </select>
              <MmButton variant="secondary" size="sm" disabled={sg.selectedIndex < 0 || sg.selectedIndex >= sg.visibleSubmissions.length - 1} onClick={() => sg.changeBy(1)} aria-label="Sinh viên tiếp theo" title="Sinh viên tiếp theo (J)">
                <ChevronRight className="h-4 w-4" />
              </MmButton>
            </div>
          </div>
        </GlassSurfaceCard>

        <GlassSurfaceCard variant="glass" padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-[#0F172A]">
              <UserRound className="h-4 w-4 text-[#0284C7]" />
              <span className="truncate font-semibold">{sg.detail?.group_name || sg.detail?.student_name || "Chọn bài nộp"}</span>
              {sg.detail && <span className="text-[#64748B]">Phiên bản v{sg.detail.version}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[#64748B]">
              <span><Keyboard className="mr-1 inline h-3.5 w-3.5" />J/K chuyển sinh viên</span>
              {sg.dirty && <span className="font-semibold text-[#B47B1E]">Bản nháp cục bộ chưa lưu{sg.draftSavedAt ? ` · tự lưu ${new Date(sg.draftSavedAt).toLocaleTimeString("vi-VN")}` : ""}</span>}
              <Badge variant={sg.detail?.is_late ? "warning" : "success"}>
                {sg.detail?.is_late
                  ? `Nộp trễ${sg.detail.late_duration_text ? ` (${sg.detail.late_duration_text})` : ""}`
                  : "Đúng hạn"}
                {sg.detail?.viva_is_late && sg.detail.viva_late_duration_text
                  ? ` · Viva trễ (${sg.detail.viva_late_duration_text})`
                  : ""}
              </Badge>
            </div>
          </div>
        </GlassSurfaceCard>
        {sg.gradebookLocked && <div role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"><LockKeyhole className="h-4 w-4" />Sổ điểm đã niêm phong. Điểm và nhận xét chỉ đọc cho tới khi có yêu cầu mở khóa được phê duyệt.</div>}
        {sg.detail?.group_beneficiary_snapshot?.length ? (
          <section aria-label="Thành viên nhận điểm nhóm" className="mb-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
            <h2 className="text-xs font-bold text-indigo-950">
              Bài nộp nhóm {sg.detail.group_name ? `"${sg.detail.group_name}"` : ""} · chấm điểm riêng cho {sg.detail.group_beneficiary_snapshot.length} thành viên
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {sg.detail.group_beneficiary_snapshot.map((member) => (
                <span key={member.student_id} className="rounded-full bg-white px-2.5 py-1 text-[11px] text-indigo-900">{member.student_name}{member.role ? ` · ${member.role}` : ""}</span>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-indigo-800">Mỗi thành viên được chấm và đồng bộ điểm riêng theo đóng góp và phần trả lời Viva cá nhân.</p>
          </section>
        ) : null}
        {sg.staleDraft && sg.detail && (
          <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <span>Bản nháp trên thiết bị này được tạo trước lần lưu điểm chính thức gần nhất ({new Date(sg.staleDraft.savedAt).toLocaleString("vi-VN")}).</span>
            <div className="flex gap-2">
              <MmButton variant="secondary" size="sm" onClick={() => { sg.setScore(sg.staleDraft!.score); sg.setFeedback(sg.staleDraft!.feedback); sg.setRubricScores(sg.staleDraft!.rubricScores); sg.setDirty(true); sg.setDraftSavedAt(sg.staleDraft!.savedAt); sg.setStaleDraft(null); }}>Xem và dùng lại bản nháp</MmButton>
              <MmButton variant="ghost" size="sm" onClick={() => { localStorage.removeItem(draftKey(sg.detail!.submission_id)); sg.setStaleDraft(null); }}>Bỏ bản nháp cũ</MmButton>
            </div>
          </div>
        )}
        <nav aria-label="Các cột chấm bài" className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 xl:hidden">
          {([1, 2] as const).map((col) => (
            <button key={col} type="button" aria-pressed={mobilePanel === col} onClick={() => setMobilePanel(col)} className={clsx("rounded-lg px-2 py-2 text-xs font-semibold", mobilePanel === col ? "bg-blue-700 text-white" : "text-slate-600 hover:bg-slate-100")}>
              {col === 1 ? "Bài nộp" : "Minh chứng & Chấm điểm"}
            </button>
          ))}
        </nav>

        {!sg.detail ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center text-sm text-slate-600">{sg.submissions.length ? "Chọn một bài nộp để bắt đầu chấm." : "Chưa có bài nộp nào."}</div>
        ) : (
          <div className={clsx("grid grid-cols-1 items-start gap-4", !leftCollapsed && !rightCollapsed && "xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]", leftCollapsed && !rightCollapsed && "xl:grid-cols-[52px_minmax(0,1fr)]", !leftCollapsed && rightCollapsed && "xl:grid-cols-[minmax(0,1fr)_52px]", leftCollapsed && rightCollapsed && "xl:grid-cols-[52px_52px]")}>
            <section className={clsx("min-w-0 rounded-[20px] glass-solid-data p-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto scroll-contain", mobilePanel !== 1 && "hidden xl:block", leftCollapsed && "xl:p-2")}>
              {leftCollapsed ? (
                <button type="button" onClick={() => setLeftCollapsed(false)} aria-label="Mở rộng cột bài nộp" title="Mở rộng cột bài nộp" className="hidden w-full justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 xl:flex"><ChevronRight className="h-5 w-5" /></button>
              ) : showEntityPicker ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <h2 className="font-mm-display text-sm font-bold text-slate-900">
                        {isGroupAssignment ? "Danh sách nhóm nộp bài" : "Danh sách sinh viên nộp bài"}
                      </h2>
                      <p className="text-[11px] text-slate-500">Chọn một dòng để mở bài nộp và chấm điểm</p>
                    </div>
                    <button type="button" onClick={() => setShowEntityPicker(false)} className="text-xs font-semibold text-blue-700 hover:underline">Quay lại bài nộp</button>
                  </div>
                  <div className="space-y-2">
                    {sg.milestoneScopedSubmissions.map((item) => {
                      const isGraded = item.teacher_score != null;
                      const isActive = item.id === sg.selectedId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => { sg.navigateTo(item.id); setShowEntityPicker(false); }}
                          className={clsx(
                            "w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition-colors",
                            isActive ? "border-blue-500 bg-blue-50/70" : "border-slate-200 bg-white hover:bg-slate-50",
                          )}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-900">{item.group_name || item.student_name}</div>
                            <div className="text-[11px] text-slate-500">Phiên bản v{item.version}{item.is_late ? ` · Trễ${item.late_duration_text ? ` (${item.late_duration_text})` : ""}` : ""}</div>
                          </div>
                          <span className={clsx("shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold", isGraded ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")}>
                            {isGraded ? `Đã chấm (${item.teacher_score}đ)` : "Chưa chấm"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between">
                    <div><h2 className="font-mm-display text-sm font-bold text-slate-900">1 · Bài nộp</h2><p className="text-[11px] text-slate-500">Tệp bài nộp và khai báo AI</p></div>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">{sg.artifacts.length} tệp</span>
                  </div>
                  <div className="mb-4 grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-500">Tự thực hiện</span><strong className="mt-1 block text-slate-900">{sg.detail.self_contribution_pct}%</strong></div>
                    <div className="rounded-lg bg-slate-50 p-2.5"><span className="text-slate-500">Commit</span><strong className="mt-1 block truncate text-slate-900">{sg.detail.git_repo_url ? (sg.detail.digest_metadata?.commit_sha as string) || "snapshot" : "Tệp tải lên"}</strong></div>
                  </div>
                  <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs">
                    <strong className="flex items-center gap-1.5 text-blue-900"><ShieldCheck className="h-3.5 w-3.5" />Khai báo AI</strong>
                    <p className="mt-1 text-slate-700">{sg.detail.ai_disclosure_data?.tools_used?.join(", ") || "Không khai báo công cụ"}</p>
                    <p className="mt-1 line-clamp-3 text-slate-600">{sg.detail.ai_disclosure_data?.usage_description || "Không có mô tả thêm."}</p>
                  </div>
                  <SubmissionArtifactList
                    detail={sg.detail}
                    artifacts={sg.artifacts}
                    selectedArtifact={sg.selectedArtifact}
                    preview={sg.preview}
                    trees={sg.trees}
                    onSelectArtifact={(artifact) => {
                      sg.setSelectedArtifact(artifact.id);
                      sg.setPreview(null);
                      if (artifact.artifact_type === "GIT_SNAPSHOT" || artifact.artifact_type === "LINK") return;
                      if (artifact.paths.length) void sg.openArtifactPath(sg.detail!.submission_id, artifact, artifact.paths[0].path);
                      else if (artifact.can_preview) void sg.openArtifactPath(sg.detail!.submission_id, artifact);
                    }}
                    onSelectPath={(artifact, path) => void sg.openArtifactPath(sg.detail!.submission_id, artifact, path)}
                    onDownload={(artifact) => void sg.downloadArtifact(artifact)}
                  />
                  <ArtifactPreviewPane preview={sg.preview} activeArtifact={activeArtifact} fileLoading={sg.fileLoading} onDownload={(a) => void sg.downloadArtifact(a)} />
                  <button type="button" onClick={() => setLeftCollapsed(true)} aria-label="Thu gọn cột bài nộp" title="Thu gọn cột bài nộp" className="mt-3 hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 xl:inline-flex"><PanelLeftClose className="h-4 w-4" />Thu cột bài nộp</button>
                </>
              )}
            </section>

            <section className={clsx("min-w-0 rounded-[20px] glass-solid-data p-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto scroll-contain", mobilePanel !== 2 && "hidden xl:block", rightCollapsed && "xl:p-2")}>
              {rightCollapsed ? (
                <button type="button" onClick={() => setRightCollapsed(false)} aria-label="Mở rộng cột Viva và chấm điểm" title="Mở rộng cột Viva và chấm điểm" className="hidden w-full justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 xl:flex"><ChevronLeft className="h-5 w-5" /></button>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="inline-flex rounded-[12px] bg-[#F1F5F9] p-1 border border-[rgba(15,23,42,0.06)]" role="tablist" aria-label="Nội dung giảng viên">
                      <button type="button" role="tab" aria-selected={rightTab === "VIVA"} onClick={() => setRightTab("VIVA")} className={clsx("rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all", rightTab === "VIVA" ? "bg-white text-[#0284C7] shadow-xs" : "text-[#475569] hover:text-[#0F172A]")}>Minh chứng &amp; Viva</button>
                      <button type="button" role="tab" aria-selected={rightTab === "GRADE"} onClick={() => setRightTab("GRADE")} className={clsx("rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all", rightTab === "GRADE" ? "bg-white text-[#0284C7] shadow-xs" : "text-[#475569] hover:text-[#0F172A]")}>Chấm điểm &amp; Rubric</button>
                    </div>
                    <button type="button" onClick={() => setRightCollapsed(true)} aria-label="Thu gọn cột Viva và chấm điểm" title="Thu gọn cột Viva và chấm điểm" className="hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 xl:inline-flex"><PanelRightClose className="h-4 w-4" />Thu cột</button>
                  </div>
                  <div role="tabpanel" hidden={rightTab !== "VIVA"} className="space-y-3">
                    {sg.detail.repo_audit_data && <RepoAuditSummaryCard audit={sg.detail.repo_audit_data} />}
                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                      <h2 className="font-mm-display text-sm font-bold text-slate-900">2 · Minh chứng &amp; Viva</h2>
                      <p className="mt-0.5 text-[11px] text-slate-500">Transcript đã niêm phong nếu có</p>
                      {sg.detail.ai_digest_summary ? (
                        <div className="mt-3 space-y-1.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Tóm tắt nội dung bài nộp (AI)
                          </div>
                          <div className="prose prose-sm max-h-[420px] min-h-[160px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed">
                            <MarkdownRenderer content={sg.detail.ai_digest_summary} />
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">Chưa có tóm tắt AI cho phiên này.</div>
                      )}
                      {sg.detail.viva_status && !["COMPLETED", "TIMEOUT", "EXPIRED"].includes(sg.detail.viva_status) && <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Sinh viên chưa hoàn thành phiên Viva. Có thể chấm bài nhưng cần cân nhắc trạng thái thẩm định.</div>}
                      {sg.detail.group_viva_members && sg.detail.group_viva_members.length > 0 ? (
                        <div className="mt-3 space-y-3">
                          {sg.detail.group_viva_members.map((member, mIdx) => {
                            const mQuestions = member.questions || [];
                            const mAnswers = member.answers || {};
                            return (
                              <div key={member.student_id || mIdx} className="rounded-xl border border-[#cfe4ee] bg-[#f5fbfd] p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#0F2236]">{member.student_name || `Thành viên ${mIdx + 1}`}</span>
                                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0f4c6e] border border-[#cfe4ee]">
                                    Viva: {member.status}
                                  </span>
                                </div>
                                {mQuestions.length > 0 ? (
                                  <div className="space-y-2">
                                    {mQuestions.map((q) => (
                                      <article key={q.id} className="rounded-lg border border-slate-200 bg-white p-2.5">
                                        <div className="text-[10px] font-bold uppercase tracking-wide text-blue-800">Câu {q.question_index} · {q.category}</div>
                                        <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-800">{q.question_text}</p>
                                        <p className="mt-1.5 whitespace-pre-wrap rounded-md bg-slate-50 p-2 text-xs leading-relaxed text-slate-700">{mAnswers[q.id]?.answer_text || "Chưa có câu trả lời."}</p>
                                      </article>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-slate-500">Chưa có câu hỏi/câu trả lời Viva cho thành viên này.</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        sg.detail.questions.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {sg.detail.questions.map((q) => (
                              <article key={q.id} className="rounded-lg border border-slate-200 p-3">
                                <div className="text-[10px] font-bold uppercase tracking-wide text-blue-800">Câu {q.question_index} · {q.category}</div>
                                <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-800">{q.question_text}</p>
                                <p className="mt-2 whitespace-pre-wrap rounded-md bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">{sg.detail!.answers[q.id]?.answer_text || "Chưa có câu trả lời."}</p>
                              </article>
                            ))}
                          </div>
                        )
                      )}
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className={sg.detail.violation_logs.length ? "h-4 w-4 text-amber-600" : "h-4 w-4 text-emerald-600"} />
                        <h3 className="text-sm font-bold text-slate-900">Rà soát liêm chính</h3>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{sg.detail.violation_logs.length ? `${sg.detail.violation_logs.length} sự kiện được ghi nhận. Đây là tín hiệu rà soát, không tự kết luận vi phạm.` : "Không ghi nhận sự kiện rời màn hình/dán."}</p>
                      <div className="mt-3 space-y-1.5">
                        {sg.detail.violation_logs.map((log, index) => (
                          <div key={`${log.type}-${index}`} className="flex justify-between rounded-md bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                            <span>{log.type}</span><span>{log.timestamp ? new Date(log.timestamp).toLocaleString("vi-VN") : ""}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div role="tabpanel" hidden={rightTab !== "GRADE"}>
                    <UnifiedGradingPanel
                      detail={sg.detail} rubric={sg.rubric} score={sg.score} setScore={sg.setScore}
                      feedback={sg.feedback} setFeedback={sg.setFeedback} rubricScores={sg.rubricScores}
                      memberScores={sg.memberScores}
                      onUpdateMemberScore={(sid, val) => { sg.setMemberScores((prev) => ({ ...prev, [sid]: val })); sg.setDirty(true); }}
                      dirty={sg.dirty} setDirty={sg.setDirty} saving={sg.saving} gradebookLocked={sg.gradebookLocked}
                      onUpdateRubricScore={sg.updateRubricScore} onApplyAiGrade={sg.applyAiOfficialGrade}
                      onDiscardDraft={() => { if (sg.detail) { localStorage.removeItem(draftKey(sg.detail.submission_id)); void sg.loadSubmission(sg.detail.submission_id); } }}
                      onSave={(advance) => void sg.saveGrade(advance)}
                    />
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      <MmModal
        open={Boolean(sg.pendingSubmissionId)}
        title="Có thay đổi chưa lưu"
        subtitle={pendingTarget ? `Bài hiện tại: ${sg.detail?.student_name} · Sẽ chuyển sang: ${pendingTarget.student_name}` : ""}
        onClose={() => sg.setPendingSubmissionId(null)}
        closeOnBackdrop={false}
        footer={
          <>
            <MmButton variant="ghost" size="sm" onClick={() => void sg.doPendingNavigation(false)}>Bỏ qua thay đổi</MmButton>
            <MmButton variant="secondary" size="sm" onClick={() => sg.setPendingSubmissionId(null)}>Ở lại</MmButton>
            <MmButton variant="primary" size="sm" onClick={() => void sg.doPendingNavigation(true)}>Lưu và chuyển</MmButton>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">Điểm hoặc nhận xét đã thay đổi. Lưu trước khi chuyển sinh viên để tránh mất dữ liệu.</p>
      </MmModal>
    </CourseWorkspaceLayout>
  );
};
