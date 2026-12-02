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

import React, { useState } from "react";
import { Download, Eye, FileSpreadsheet, FileText, Search } from "lucide-react";
import type { AttendancePolicy, AttendanceSession } from "../../../../../services/attendanceService";
import { MmModal } from "../../../components/MmModal";
import { AttendancePolicyForm } from "./AttendancePolicyForm";

interface AttendanceSessionListViewProps {
  sessions: AttendanceSession[];
  todaySessions: AttendanceSession[];
  filteredSessions: AttendanceSession[];
  leaveRequests: any[];
  policy: AttendancePolicy | null;
  savingPolicy: boolean;
  activeTab: "today" | "history" | "leave_requests" | "policy";
  creationMode: "LIVE" | "PAST";
  sessionTitle: string;
  validMinutes: number;
  pastDate: string;
  isSubmittingSession: boolean;
  search: string;
  statusFilter: string;
  onChangeTab: (tab: "today" | "history" | "leave_requests" | "policy") => void;
  onChangeCreationMode: (mode: "LIVE" | "PAST") => void;
  onChangeSessionTitle: (v: string) => void;
  onChangeValidMinutes: (v: number) => void;
  onChangePastDate: (v: string) => void;
  onChangeSearch: (v: string) => void;
  onChangeStatusFilter: (v: string) => void;
  onCreateSession: (e: React.FormEvent) => void;
  onInspectSession: (sessionId: string) => void;
  onReviewLeave: (sessionId: string, studentId: string, action: "APPROVE" | "REJECT") => void;
  onSavePolicy: (next: Omit<AttendancePolicy, "version">) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
}

export const AttendanceSessionListView: React.FC<AttendanceSessionListViewProps> = ({
  sessions,
  todaySessions,
  filteredSessions,
  leaveRequests,
  policy,
  savingPolicy,
  activeTab,
  creationMode,
  sessionTitle,
  validMinutes,
  pastDate,
  isSubmittingSession,
  search,
  statusFilter,
  onChangeTab,
  onChangeCreationMode,
  onChangeSessionTitle,
  onChangeValidMinutes,
  onChangePastDate,
  onChangeSearch,
  onChangeStatusFilter,
  onCreateSession,
  onInspectSession,
  onReviewLeave,
  onSavePolicy,
  onExportExcel,
  onExportCsv,
}) => {
  const [detailLeave, setDetailLeave] = useState<any | null>(null);
  const pendingLeaveRequests = leaveRequests.filter((lr) => !lr.status || lr.status === "PENDING");
  const renderSessionRow = (s: AttendanceSession, buttonLabel: string) => {
    const isOpen = s.status === "ACTIVE" || s.status === "OPEN";
    return (
      <div
        key={s.id}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#539189]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h4 className="font-bold text-sm text-[#0f2236]">{s.title}</h4>
          <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-3">
            <span>Thời gian: {new Date(s.starts_at).toLocaleString("vi-VN")}</span>
            <span>Có mặt: <strong>{s.present_count ?? 0}/{s.student_count ?? 0}</strong></span>
            <span>Vắng: <strong>{(s.student_count ?? 0) - (s.present_count ?? 0)}</strong></span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
              isOpen ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {isOpen ? "Đang mở" : "Đã đóng"}
          </span>
          <button
            type="button"
            onClick={() => onInspectSession(s.id)}
            className="px-3 py-1.5 rounded-lg border border-[#539189] bg-[#539189]/10 text-xs font-semibold text-[#539189] hover:bg-[#539189]/20"
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#539189]/15 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0f2236]">Điểm Danh QR / PIN</h1>
          <p className="text-xs text-slate-500">Quản lý phiên điểm danh trực tiếp, lịch sử và đơn xin nghỉ phép.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#539189] text-white hover:bg-[#539189]/90 shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Xuất Excel (.xls)</span>
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
          >
            <Download className="h-4 w-4" />
            <span>Xuất CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-[#0f2236] border-b border-[#539189]/15 pb-2.5">
              Tạo phiên điểm danh mới
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Thời điểm điểm danh</label>
              <div className="grid grid-cols-2 gap-2">
                {(["LIVE", "PAST"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeCreationMode(mode)}
                    className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                      creationMode === mode
                        ? "border-[#a15809] bg-[#fffdf5] text-[#a15809] shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {mode === "LIVE" ? "Trực tiếp (Hiện tại)" : "Ngày đã trôi qua"}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={onCreateSession} className="space-y-3.5">
              {creationMode === "PAST" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Chọn ngày/giờ điểm danh bù *</label>
                  <input
                    type="datetime-local"
                    required
                    value={pastDate}
                    onChange={(e) => onChangePastDate(e.target.value)}
                    className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label htmlFor="attendance-session-title" className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên phiên
                </label>
                <input
                  id="attendance-session-title"
                  type="text"
                  required
                  value={sessionTitle}
                  onChange={(e) => onChangeSessionTitle(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
                />
              </div>
              {creationMode === "LIVE" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Thời gian làm hiệu lực (phút)</label>
                  <select
                    value={validMinutes}
                    onChange={(e) => onChangeValidMinutes(Number(e.target.value))}
                    className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
                  >
                    <option value={5}>5 phút</option>
                    <option value={10}>10 phút</option>
                    <option value={15}>15 phút</option>
                    <option value={30}>30 phút</option>
                  </select>
                </div>
              )}
              <button
                type="submit"
                disabled={isSubmittingSession}
                className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#0f2236] text-white hover:bg-slate-800 shadow-sm"
              >
                {isSubmittingSession ? "Đang mở..." : "Mở phiên điểm danh"}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-4 border-b border-[#539189]/15 pb-2">
            {(
              [
                { id: "today", label: `Điểm danh hôm nay (${todaySessions.length})` },
                { id: "history", label: `Lịch sử toàn môn (${sessions.length})` },
                { id: "leave_requests", label: `Đơn xin nghỉ phép (${pendingLeaveRequests.length})` },
                { id: "policy", label: "Chính sách chuyên cần" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`text-sm font-bold pb-2 border-b-2 transition-all ${
                  activeTab === t.id
                    ? "border-[#a15809] text-[#a15809]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "today" && (
            <div className="space-y-2.5">
              {todaySessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  Hôm nay chưa có phiên điểm danh nào.
                </div>
              ) : (
                todaySessions.map((s) => renderSessionRow(s, "Chi tiết & Đổi trạng thái"))
              )}
            </div>
          )}

          {activeTab === "history" && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center gap-2">
                <div className="relative flex-1 w-full">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => onChangeSearch(e.target.value)}
                    placeholder="Tìm kiếm theo tên phiên..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-[#539189] focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => onChangeStatusFilter(e.target.value)}
                  className="text-xs rounded-xl border border-slate-300 p-2 focus:border-[#539189] focus:outline-none"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="OPEN">Đang mở</option>
                  <option value="CLOSED">Đã đóng</option>
                </select>
              </div>
              {filteredSessions.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  Chưa có phiên điểm danh nào.
                </div>
              ) : (
                <div className="space-y-2.5">{filteredSessions.map((s) => renderSessionRow(s, "Chi tiết"))}</div>
              )}
            </div>
          )}

          {activeTab === "leave_requests" && (
            <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                    <th className="py-2.5 px-3">SINH VIÊN</th>
                    <th className="py-2.5 px-3">BUỔI HỌC</th>
                    <th className="py-2.5 px-3">LÝ DO</th>
                    <th className="py-2.5 px-3">MINH CHỨNG</th>
                    <th className="py-2.5 px-3 text-right">DUYỆT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {pendingLeaveRequests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Hiện không có đơn xin nghỉ phép nào cần xử lý.
                      </td>
                    </tr>
                  ) : (
                    pendingLeaveRequests.map((lr) => (
                      <tr key={lr.id || `${lr.session_id}-${lr.student_id}`}>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{lr.student_name}</td>
                        <td className="py-2.5 px-3 text-slate-600">{lr.session_title}</td>
                        <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate">{lr.reason}</td>
                        <td className="py-2.5 px-3">
                          {lr.file_url ? (
                            <a href={lr.file_url} target="_blank" rel="noreferrer" className="text-[#a15809] hover:underline flex items-center gap-1 font-semibold">
                              <FileText className="h-3 w-3" /><span>Xem tệp</span>
                            </a>
                          ) : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button type="button" onClick={() => setDetailLeave(lr)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold text-[10px] hover:bg-slate-50">
                            <Eye className="h-3 w-3" /><span>Xem chi tiết</span>
                          </button>
                          <button type="button" onClick={() => onReviewLeave(lr.session_id, lr.id || lr.student_id, "APPROVE")} className="px-2 py-1 rounded bg-emerald-600 text-white font-bold text-[10px]">Duyệt</button>
                          <button type="button" onClick={() => onReviewLeave(lr.session_id, lr.id || lr.student_id, "REJECT")} className="px-2 py-1 rounded bg-rose-600 text-white font-bold text-[10px]">Từ chối</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <MmModal
            open={Boolean(detailLeave)}
            onClose={() => setDetailLeave(null)}
            title="Chi tiết đơn xin nghỉ phép"
            subtitle={detailLeave ? `${detailLeave.student_name} · ${detailLeave.session_title}` : undefined}
            footer={
              detailLeave ? (
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setDetailLeave(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">Đóng</button>
                  <button type="button" onClick={() => { onReviewLeave(detailLeave.session_id, detailLeave.id || detailLeave.student_id, "REJECT"); setDetailLeave(null); }} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold">Từ chối</button>
                  <button type="button" onClick={() => { onReviewLeave(detailLeave.session_id, detailLeave.id || detailLeave.student_id, "APPROVE"); setDetailLeave(null); }} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">Duyệt đơn</button>
                </div>
              ) : null
            }
          >
            {detailLeave && (
              <div className="space-y-3 text-xs text-slate-700">
                <div><strong className="text-slate-900">Sinh viên:</strong> {detailLeave.student_name} ({detailLeave.student_code || detailLeave.student_email || ""})</div>
                <div><strong className="text-slate-900">Buổi học:</strong> {detailLeave.session_title}</div>
                <div>
                  <strong className="block text-slate-900 mb-1">Nội dung lý do xin nghỉ:</strong>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 whitespace-pre-wrap leading-relaxed">{detailLeave.reason}</div>
                </div>
              </div>
            )}
          </MmModal>

          {activeTab === "policy" && (
            <AttendancePolicyForm
              policy={policy}
              savingPolicy={savingPolicy}
              onSavePolicy={onSavePolicy}
            />
          )}
        </div>
      </div>
    </div>
  );
};
