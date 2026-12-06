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
import {
  CalendarCheck,
  CalendarPlus,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  Inbox,
  Search,
  ShieldCheck,
} from "lucide-react";
import { FrostedPageHeader } from "../../../../../components/layouts";
import {
  Badge,
  Button,
  CometProgressBar,
  EmptyState,
  GlassSegmentedTabs,
  GlassSurfaceCard,
  Modal,
} from "../../../../../components/ui";
import type { AttendancePolicy, AttendanceSession } from "../../../../../services/attendanceService";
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

const inputCls =
  "w-full min-h-[40px] text-xs rounded-[12px] border border-[rgba(15,23,42,0.14)] bg-white/90 px-3 py-2 text-[#0F172A] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20";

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
    const total = s.student_count ?? 0;
    const present = s.present_count ?? 0;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;

    return (
      <GlassSurfaceCard
        key={s.id}
        variant="glass"
        padding="md"
        interactive
        onClick={() => onInspectSession(s.id)}
        className="space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-display font-bold text-sm text-[#0F172A] truncate">{s.title}</h4>
              <Badge variant={isOpen ? "success" : "neutral"}>
                {isOpen ? "Đang mở" : "Đã đóng"}
              </Badge>
            </div>
            <div className="text-xs text-[#64748B] mt-1 flex flex-wrap items-center gap-3 tabular-nums">
              <span>{new Date(s.starts_at).toLocaleString("vi-VN")}</span>
              <span>
                Có mặt: <strong className="text-[#0F172A]">{present}/{total}</strong>
              </span>
              <span>
                Vắng: <strong className="text-[#C83246]">{Math.max(0, total - present)}</strong>
              </span>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onInspectSession(s.id);
            }}
          >
            {buttonLabel}
          </Button>
        </div>

        {total > 0 && <CometProgressBar value={rate} tone={rate >= 80 ? "success" : "primary"} />}
      </GlassSurfaceCard>
    );
  };

  const tabItems = [
    {
      id: "today" as const,
      label: "Hôm nay",
      badge: todaySessions.length,
      icon: <CalendarCheck className="w-4 h-4" />,
    },
    {
      id: "history" as const,
      label: "Lịch sử toàn môn",
      badge: sessions.length,
      icon: <History className="w-4 h-4" />,
    },
    {
      id: "leave_requests" as const,
      label: "Đơn xin nghỉ",
      badge: pendingLeaveRequests.length,
      icon: <Inbox className="w-4 h-4" />,
    },
    {
      id: "policy" as const,
      label: "Chính sách",
      icon: <ShieldCheck className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Điểm danh QR / PIN"
        description="Tạo phiên điểm danh trực tiếp xoay vòng 30 giây, theo dõi sĩ số và duyệt đơn xin nghỉ phép."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={onExportExcel}
              leftIcon={<FileSpreadsheet className="h-4 w-4 text-[#0284C7]" />}
            >
              Xuất Excel (.xls)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onExportCsv}
              leftIcon={<Download className="h-4 w-4 text-[#2E7D5B]" />}
            >
              Xuất CSV
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create Session Panel */}
        <GlassSurfaceCard variant="glass" padding="lg" className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-[rgba(15,23,42,0.08)] pb-3">
            <CalendarPlus className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            <h3 className="font-display font-bold text-sm text-[#0F172A]">
              Tạo phiên điểm danh mới
            </h3>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#475569] mb-1.5">
              Thời điểm điểm danh
            </span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Thời điểm điểm danh">
              {(["LIVE", "PAST"] as const).map((mode) => {
                const checked = creationMode === mode;
                return (
                  <label
                    key={mode}
                    className={`flex items-center gap-2 p-2.5 rounded-[12px] text-xs font-semibold border cursor-pointer transition-all ${
                      checked
                        ? "border-[#0284C7] bg-[#E0F2FE]/70 text-[#0369A1]"
                        : "border-[rgba(15,23,42,0.12)] bg-white/80 text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="attendance-creation-mode"
                      checked={checked}
                      onChange={() => onChangeCreationMode(mode)}
                      className="h-3.5 w-3.5 text-[#0284C7]"
                    />
                    <span>{mode === "LIVE" ? "Trực tiếp" : "Ngày đã qua"}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <form onSubmit={onCreateSession} className="space-y-3.5">
            {creationMode === "PAST" && (
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Chọn ngày/giờ điểm danh bù *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={pastDate}
                  onChange={(e) => onChangePastDate(e.target.value)}
                  className={inputCls}
                />
              </div>
            )}

            <div>
              <label htmlFor="attendance-session-title" className="block text-xs font-semibold text-[#475569] mb-1">
                Tên phiên điểm danh *
              </label>
              <input
                id="attendance-session-title"
                type="text"
                required
                value={sessionTitle}
                onChange={(e) => onChangeSessionTitle(e.target.value)}
                className={inputCls}
              />
            </div>

            {creationMode === "LIVE" && (
              <div>
                <span className="block text-xs font-semibold text-[#475569] mb-1.5">
                  Thời gian hiệu lực (phút)
                </span>
                <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Thời gian hiệu lực">
                  {[5, 10, 15, 30].map((mins) => {
                    const checked = validMinutes === mins;
                    return (
                      <label
                        key={mins}
                        className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-[10px] text-xs font-semibold border cursor-pointer tabular-nums transition-all ${
                          checked
                            ? "border-[#0284C7] bg-[#E0F2FE]/75 text-[#0369A1]"
                            : "border-[rgba(15,23,42,0.12)] bg-white/80 text-[#475569] hover:text-[#0F172A]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="attendance-valid-minutes"
                          checked={checked}
                          onChange={() => onChangeValidMinutes(mins)}
                          className="sr-only"
                        />
                        <span>{mins}p</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              loading={isSubmittingSession}
              className="w-full"
            >
              Mở phiên điểm danh
            </Button>
          </form>
        </GlassSurfaceCard>

        {/* Right: Tabs & Sessions / Leave Requests / Policy */}
        <div className="lg:col-span-8 space-y-4">
          <GlassSegmentedTabs
            items={tabItems}
            activeId={activeTab}
            onChange={onChangeTab}
            ariaLabel="Quản lý điểm danh"
          />

          {activeTab === "today" && (
            <div className="space-y-3">
              {todaySessions.length === 0 ? (
                <EmptyState
                  title="Hôm nay chưa có phiên điểm danh"
                  description="Tạo phiên điểm danh mới ở cột bên trái để phát mã QR và PIN 6 số cho lớp."
                />
              ) : (
                todaySessions.map((s) => renderSessionRow(s, "Chi tiết & Đổi trạng thái"))
              )}
            </div>
          )}

          {activeTab === "history" && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center gap-2.5">
                <div className="relative flex-1 w-full">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => onChangeSearch(e.target.value)}
                    placeholder="Tìm kiếm theo tên phiên…"
                    className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs rounded-[12px] glass-surface-2 text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => onChangeStatusFilter(e.target.value)}
                  className="min-h-[40px] text-xs rounded-[12px] glass-surface-2 px-3 py-2 text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="OPEN">Đang mở</option>
                  <option value="CLOSED">Đã đóng</option>
                </select>
              </div>

              {filteredSessions.length === 0 ? (
                <EmptyState
                  variant="no-results"
                  title="Không có phiên điểm danh phù hợp"
                  description="Thử thay đổi từ khóa tìm kiếm hoặc trạng thái lọc."
                />
              ) : (
                <div className="space-y-3">
                  {filteredSessions.map((s) => renderSessionRow(s, "Chi tiết"))}
                </div>
              )}
            </div>
          )}

          {activeTab === "leave_requests" && (
            <GlassSurfaceCard variant="solid" padding="none" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[rgba(15,23,42,0.08)] font-semibold text-[#475569]">
                      <th className="py-3 px-4">Sinh viên</th>
                      <th className="py-3 px-4">Buổi học</th>
                      <th className="py-3 px-4">Lý do</th>
                      <th className="py-3 px-4">Minh chứng</th>
                      <th className="py-3 px-4 text-right">Duyệt đơn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(15,23,42,0.06)]">
                    {pendingLeaveRequests.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-[#64748B]">
                          Hiện không có đơn xin nghỉ phép nào cần xử lý.
                        </td>
                      </tr>
                    ) : (
                      pendingLeaveRequests.map((lr) => (
                        <tr
                          key={lr.id || `${lr.session_id}-${lr.student_id}`}
                          className="hover:bg-[#F0F9FF]/50"
                        >
                          <td className="py-3 px-4 font-semibold text-[#0F172A]">{lr.student_name}</td>
                          <td className="py-3 px-4 text-[#475569]">{lr.session_title}</td>
                          <td className="py-3 px-4 text-[#334155] max-w-xs truncate">{lr.reason}</td>
                          <td className="py-3 px-4">
                            {lr.file_url ? (
                              <a
                                href={lr.file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#0284C7] hover:underline inline-flex items-center gap-1 font-semibold"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>Xem tệp</span>
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setDetailLeave(lr)}
                              leftIcon={<Eye className="h-3.5 w-3.5" />}
                            >
                              Chi tiết...
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() =>
                                onReviewLeave(lr.session_id, lr.id || lr.student_id, "APPROVE")
                              }
                            >
                              Duyệt
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                onReviewLeave(lr.session_id, lr.id || lr.student_id, "REJECT")
                              }
                            >
                              Từ chối
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </GlassSurfaceCard>
          )}

          {activeTab === "policy" && (
            <AttendancePolicyForm
              policy={policy}
              savingPolicy={savingPolicy}
              onSavePolicy={onSavePolicy}
            />
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(detailLeave)}
        onClose={() => setDetailLeave(null)}
        title="Chi tiết đơn xin nghỉ phép"
        subtitle={detailLeave ? `${detailLeave.student_name} · ${detailLeave.session_title}` : undefined}
        footer={
          detailLeave ? (
            <>
              <Button variant="ghost" onClick={() => setDetailLeave(null)}>
                Đóng
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  onReviewLeave(detailLeave.session_id, detailLeave.id || detailLeave.student_id, "REJECT");
                  setDetailLeave(null);
                }}
              >
                Từ chối
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  onReviewLeave(detailLeave.session_id, detailLeave.id || detailLeave.student_id, "APPROVE");
                  setDetailLeave(null);
                }}
              >
                Duyệt đơn
              </Button>
            </>
          ) : undefined
        }
      >
        {detailLeave && (
          <div className="space-y-3 text-sm text-[#334155]">
            <div>
              <strong className="text-[#0F172A]">Sinh viên:</strong> {detailLeave.student_name}{" "}
              {detailLeave.student_code || detailLeave.student_email
                ? `(${detailLeave.student_code || detailLeave.student_email})`
                : ""}
            </div>
            <div>
              <strong className="text-[#0F172A]">Buổi học:</strong> {detailLeave.session_title}
            </div>
            <div>
              <strong className="block text-[#0F172A] mb-1.5">Nội dung lý do xin nghỉ:</strong>
              <div className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-[#F8FAFC] p-3.5 whitespace-pre-wrap leading-relaxed text-xs">
                {detailLeave.reason}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
