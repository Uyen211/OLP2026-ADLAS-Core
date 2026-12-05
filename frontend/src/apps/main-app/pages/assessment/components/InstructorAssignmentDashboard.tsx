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

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, Download, History, Search, Users } from "lucide-react";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseService } from "../../../../../services/courseService";
import { httpDownloadBlob } from "../../../../../services/httpClient";
import type {
  AssignmentDetail,
  MilestoneResponse,
  StudentGroupResponse,
  SubmissionReviewSummaryItem,
} from "../../../../../types/assessment";
import type { RosterItemResponse } from "../../../../../types/course";
import { MmModal } from "../../../components/MmModal";
import { computeAverageScore, computeWeightedMilestoneScore, matchesGroupMember } from "./instructorDashboardUtils";

interface Props {
  courseId: string;
  assignment: AssignmentDetail;
  milestones: MilestoneResponse[];
}

export const InstructorAssignmentDashboard: React.FC<Props> = ({ courseId, assignment, milestones }) => {
  const [submissions, setSubmissions] = useState<SubmissionReviewSummaryItem[]>([]);
  const [roster, setRoster] = useState<RosterItemResponse[]>([]);
  const [groups, setGroups] = useState<StudentGroupResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SUBMITTED" | "MISSING">("ALL");
  const [milestoneFilter, setMilestoneFilter] = useState<string>("ALL");
  const [historyTarget, setHistoryTarget] = useState<{ label: string; items: SubmissionReviewSummaryItem[] } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadLatestArtifact = async (submissionId: string, version: number) => {
    setDownloadingId(submissionId);
    try {
      const arts = await assessmentService.listSubmissionArtifacts(submissionId);
      const fileArt = arts.find((a) => a.artifact_type !== "LINK");
      if (fileArt) {
        await httpDownloadBlob(
          assessmentService.getSubmissionArtifactDownloadUrl(submissionId, fileArt.id),
          fileArt.original_name || `submission-v${version}`
        );
      }
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      assessmentService.listAssignmentSubmissions(assignment.id).catch(() => [] as SubmissionReviewSummaryItem[]),
      courseService.listRoster(courseId, { page: 1, pageSize: 200 }).then((r) => r.items).catch(() => [] as RosterItemResponse[]),
      assignment.is_group_assignment
        ? assessmentService.listGroups(assignment.id).catch(() => [] as StudentGroupResponse[])
        : Promise.resolve([] as StudentGroupResponse[]),
    ])
      .then(([subs, students, grpList]) => {
        if (!active) return;
        setSubmissions(subs);
        setRoster(students.filter((s) => s.status === "ACTIVE"));
        setGroups(grpList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assignment.id, assignment.is_group_assignment, courseId]);

  const isGroup = assignment.is_group_assignment;
  const totalEntities = isGroup ? groups.length : roster.length;

  const milestoneStats = useMemo(() => {
    const countSubmittedFor = (milestoneId?: string) => {
      const relevant = milestoneId ? submissions.filter((s) => s.milestone_id === milestoneId) : submissions;
      const keys = new Set(relevant.map((s) => (isGroup ? s.group_id || s.user_id : s.user_id)));
      const gradedKeys = new Set(
        relevant.filter((s) => s.teacher_score != null).map((s) => (isGroup ? s.group_id || s.user_id : s.user_id))
      );
      return { submitted: keys.size, graded: gradedKeys.size, late: relevant.filter((s) => s.is_late).length, avg: computeAverageScore(relevant) };
    };
    if (assignment.submission_schedule_mode === "MILESTONES" && milestones.length > 0) {
      return milestones.map((m) => ({
        id: m.id,
        title: m.title,
        dueDate: m.due_date,
        weight: m.weight_percent,
        ...countSubmittedFor(m.id),
      }));
    }
    return [
      {
        id: "single",
        title: assignment.title,
        dueDate: assignment.due_date,
        weight: assignment.weight_percent ?? 100,
        ...countSubmittedFor(undefined),
      },
    ];
  }, [assignment, milestones, submissions, isGroup]);

  const entityRows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const filteredSubs = milestoneFilter === "ALL"
      ? submissions
      : submissions.filter((s) => s.milestone_id === milestoneFilter);
    const list = isGroup
      ? groups.map((g) => {
          const items = filteredSubs.filter((s) => s.group_id === g.id);
          return { id: g.id, name: g.group_name, sub: `${g.members.length} thành viên`, items };
        })
      : roster.map((r) => {
          const items = filteredSubs.filter((s) => s.user_id === r.user_id);
          return { id: r.user_id, name: r.full_name, sub: r.user_code || r.email, items };
        });
    return list.filter((row) => {
      const matchQuery = !q || `${row.name} ${row.sub}`.toLocaleLowerCase().includes(q) || matchesGroupMember(row.items, q);
      if (!matchQuery) return false;
      if (statusFilter === "SUBMITTED") return row.items.length > 0;
      if (statusFilter === "MISSING") return row.items.length === 0;
      return true;
    });
  }, [groups, isGroup, milestoneFilter, query, roster, statusFilter, submissions]);

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Đang tải thống kê nộp bài…</div>;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F2236]">Thống kê tiến độ nộp bài</h2>
            <p className="text-xs text-[#4A5F75]">
              Tổng số {isGroup ? "nhóm" : "sinh viên"} trong lớp: <strong>{totalEntities}</strong>
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {milestoneStats.map((stat) => {
            const pct = totalEntities > 0 ? Math.round((stat.submitted / totalEntities) * 100) : 0;
            return (
              <div key={stat.id} className="rounded-xl border border-slate-200 bg-[#F5FBFD] p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2236]">{stat.title}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0284C7]">
                    {stat.submitted}/{totalEntities}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-[#0284C7]" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#4A5F75]">
                  <span>Hạn: {new Date(stat.dueDate).toLocaleDateString("vi-VN")}</span>
                  <span>Đã chấm: {stat.graded} · Trễ: {stat.late}{stat.avg != null ? ` · TB: ${stat.avg}` : ""}</span>
                </div>
                {assignment.submission_schedule_mode === "MILESTONES" && stat.id !== "single" && (
                  <div className="mt-2.5 border-t border-slate-200 pt-2">
                    <Link
                      to={`/courses/${courseId}/assignments/${assignment.id}/speedgrader?milestoneId=${stat.id}`}
                      className="inline-flex items-center text-[11px] font-bold text-[#0284C7] hover:underline"
                    >
                      Chấm giai đoạn này →
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#0F2236]">
            <Users className="h-4 w-4 text-[#0284C7]" />
            <span>Danh sách {isGroup ? "nhóm" : "sinh viên"} &amp; Lịch sử nộp bài ({entityRows.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isGroup ? "Tìm tên nhóm…" : "Tìm tên hoặc MSSV…"}
                className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs"
              />
            </label>
            {assignment.submission_schedule_mode === "MILESTONES" && milestones.length > 0 && (
              <select
                aria-label="Lọc theo mốc nộp bài"
                value={milestoneFilter}
                onChange={(e) => setMilestoneFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="ALL">Tất cả các mốc</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>{m.title}</option>
                ))}
              </select>
            )}
            <select
              aria-label="Lọc trạng thái nộp"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | "SUBMITTED" | "MISSING")}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="ALL">Tất cả</option>
              <option value="SUBMITTED">Đã nộp</option>
              <option value="MISSING">Chưa nộp</option>
            </select>
          </div>
        </div>

        {entityRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            {totalEntities === 0
              ? `Chưa có ${isGroup ? "nhóm" : "sinh viên"} nào trong bài tập này.`
              : "Không tìm thấy kết quả phù hợp với bộ lọc."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-[#0F2236]">
                <tr>
                  <th className="px-4 py-3 font-semibold">{isGroup ? "Nhóm" : "Sinh viên"}</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 font-semibold">Điểm</th>
                  <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entityRows.map((row) => {
                  const latest = row.items[0];
                  const isMultiMilestone = assignment.submission_schedule_mode === "MILESTONES" && milestones.length > 0 && milestoneFilter === "ALL";
                  const weightedTotal = isMultiMilestone ? computeWeightedMilestoneScore(row.items, milestones) : null;
                  return (
                    <tr key={row.id} className="hover:bg-[#F5FBFD]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F2236]">{row.name}</div>
                        <div className="text-[11px] text-slate-500">{row.sub}</div>
                      </td>
                      <td className="px-4 py-3">
                        {isMultiMilestone ? (
                          <div className="flex flex-wrap gap-1">
                            {milestones.map((ms) => {
                              const msSub = row.items.find((s) => s.milestone_id === ms.id);
                              return (
                                <span key={ms.id} className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${msSub ? (msSub.is_late ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700") : "bg-slate-100 text-slate-500"}`}>
                                  {ms.title}: {msSub ? (msSub.teacher_score != null ? `${msSub.teacher_score}đ` : msSub.is_late ? `Trễ (${msSub.late_duration_text || ""})` : "Đã nộp") : "Chưa nộp"}
                                </span>
                              );
                            })}
                          </div>
                        ) : latest ? (
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${latest.is_late ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>
                            <CheckCircle2 className="h-3 w-3" /> {latest.is_late ? `Trễ${latest.late_duration_text ? ` (${latest.late_duration_text})` : ""}` : "Đã nộp"} ({row.items.length} lượt · v{latest.version})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                            <Clock className="h-3 w-3" /> Chưa có bài nộp
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#0F2236]">
                        {isMultiMilestone ? (weightedTotal != null ? `${weightedTotal} (TB)` : "—") : (latest?.teacher_score != null ? latest.teacher_score : "—")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setHistoryTarget({ label: row.name, items: row.items })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-[#0F2236] hover:bg-slate-50"
                          >
                            <History className="h-3.5 w-3.5" /> Lịch sử ({row.items.length})
                          </button>
                          {latest && (
                            <Link
                              to={`/courses/${courseId}/assignments/${assignment.id}/speedgrader?submissionId=${latest.id}`}
                              className="rounded-lg bg-[#0F2236] px-2.5 py-1.5 font-semibold text-white hover:bg-[#173452]"
                            >
                              Chấm bài
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <MmModal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={historyTarget ? `Lịch sử nộp bài: ${historyTarget.label}` : "Lịch sử nộp bài"}
        maxWidthClass="max-w-2xl"
      >
        {historyTarget && (
          historyTarget.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              Chưa có lịch sử nộp bài nào cho {isGroup ? "nhóm" : "sinh viên"} này.
            </div>
          ) : (
            <ul className="max-h-[60vh] space-y-3 overflow-y-auto pr-1 text-xs">
              {historyTarget.items.map((sub) => (
                <li key={sub.id} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F2236]">Phiên bản v{sub.version} · {sub.project_title || assignment.title}</span>
                    <span className={sub.is_late ? "font-semibold text-rose-700" : "font-semibold text-emerald-700"}>
                      {sub.is_late ? `Nộp trễ${sub.late_duration_text ? ` (${sub.late_duration_text})` : ""}` : "Đúng hạn"}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-500">Nộp lúc: {new Date(sub.submitted_at).toLocaleString("vi-VN")}</p>
                  {sub.git_repo_url && <p className="mt-1 truncate text-blue-700">GitHub: {sub.git_repo_url}</p>}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span>Điểm: <strong>{sub.teacher_score ?? "Chưa chấm"}</strong></span>
                    <div className="flex items-center gap-3">
                      <button type="button" disabled={downloadingId === sub.id} onClick={() => void handleDownloadLatestArtifact(sub.id, sub.version)} className="inline-flex items-center gap-1 font-semibold text-[#0f4c6e] hover:underline disabled:opacity-50">
                        <Download className="h-3.5 w-3.5" />
                        <span>{downloadingId === sub.id ? "Đang tải..." : "Tải tệp"}</span>
                      </button>
                      <Link to={`/courses/${courseId}/assignments/${assignment.id}/speedgrader?submissionId=${sub.id}`} className="font-semibold text-[#0284C7] hover:underline">Mở trong SpeedGrader →</Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </MmModal>
    </div>
  );
};
