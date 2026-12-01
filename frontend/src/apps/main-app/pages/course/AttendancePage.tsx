// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  Clock,
  Download,
  QrCode,
  Search,
  FileSpreadsheet,
  FileText,
  Maximize2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
import {
  attendanceService,
  type AttendanceCredential,
  type AttendanceRecord,
  type AttendanceSession,
  type AttendanceStatus,
} from "../../../../services/attendanceService";
import { useAuthStore } from "../../../../stores/authStore";
import { Badge, Button, Dialog } from "../../../../components/ui";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";

export const AttendancePage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const me = useAuthStore((s) => s.me);
  const role = me?.course_roles?.find((item) => item.course_id === courseId)?.role;
  const instructor = role === "INSTRUCTOR" || role === "TA" || me?.system_role === "ADMIN";

  // State
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [activeSession, setActiveSession] = useState<AttendanceCredential | null>(null);
  const [activeTab, setActiveTab] = useState<"today" | "history" | "leave_requests">("today");
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);

  // Create Form State
  const [creationMode, setCreationMode] = useState<"LIVE" | "PAST">("LIVE");
  const [sessionTitle, setSessionTitle] = useState("Điểm danh buổi 1");
  const [validMinutes, setValidMinutes] = useState(5);
  const [pastDate, setPastDate] = useState("");
  const [isSubmittingSession, setIsSubmittingSession] = useState(false);

  // Search & Filter State
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Selected Session for Detail View (Screen B)
  const [inspectingSessionId, setInspectingSessionId] = useState<string | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [remainingTime, setRemainingTime] = useState(0);
  const [qrRotationsLeft, setQrRotationsLeft] = useState(30);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  // Student State
  const [studentPin, setStudentPin] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveSessionId, setLeaveSessionId] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Notice & Errors
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Load Data
  const loadSessions = useCallback(async () => {
    try {
      const list = await attendanceService.list(courseId);
      setSessions(list);
      if (list.length > 0 && !sessionTitle.includes("buổi")) {
        setSessionTitle(`Điểm danh buổi ${list.length + 1}`);
      }
    } catch (e: any) {
      setError(e?.message || "Không tải được lịch sử điểm danh.");
    }
  }, [courseId, sessionTitle]);

  const loadLeaveRequests = useCallback(async () => {
    if (!instructor) return;
    try {
      const data = await attendanceService.listCourseLeaveRequests(courseId);
      setLeaveRequests(data);
    } catch {
      // Non-blocking
    }
  }, [courseId, instructor]);

  const loadSessionRecords = useCallback(async (sessionId: string) => {
    try {
      const list = await attendanceService.records(sessionId);
      setRecords(list);
    } catch (e: any) {
      setError(e?.message || "Không tải được danh sách sinh viên.");
    }
  }, []);

  useEffect(() => {
    void loadSessions();
    void loadLeaveRequests();
  }, [loadSessions, loadLeaveRequests]);

  // QR / PIN Rotation & Countdown Timer
  useEffect(() => {
    if (!activeSession) return;
    const tick = () => {
      const expiresAt = Date.parse(activeSession.session_expires_at);
      if (expiresAt <= Date.now()) {
        setActiveSession(null);
        void loadSessions();
        return;
      }
      const seconds = Math.max(0, Math.ceil((Date.parse(activeSession.valid_until) - Date.now()) / 1000));
      setQrRotationsLeft(seconds);
      const totalRemaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setRemainingTime(totalRemaining);

      if (seconds === 0) {
        attendanceService.credential(activeSession.session_id).then(setActiveSession).catch(() => undefined);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession, loadSessions]);

  // Handlers
  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingSession(true);
    setError("");
    try {
      const payload: any = {
        title: sessionTitle.trim(),
        valid_minutes: validMinutes,
        rotation_seconds: 30,
      };
      if (creationMode === "PAST" && pastDate) {
        payload.starts_at = new Date(pastDate).toISOString();
      }
      const cred = await attendanceService.create(courseId, payload);
      if (creationMode === "LIVE") {
        setActiveSession(cred);
        setInspectingSessionId(cred.session_id);
      }
      setNotice(`Đã tạo phiên "${sessionTitle}".`);
      await loadSessions();
      if (cred.session_id) {
        await loadSessionRecords(cred.session_id);
      }
    } catch (e: any) {
      setError(e?.message || "Không thể tạo phiên điểm danh.");
    } finally {
      setIsSubmittingSession(false);
    }
  };

  const handleUpdateStudentStatus = async (
    record: AttendanceRecord,
    newStatus: AttendanceStatus
  ) => {
    if (!inspectingSessionId) return;
    try {
      await attendanceService.update(
        inspectingSessionId,
        record.user_id,
        newStatus,
        "Giảng viên cập nhật thủ công",
        record.version
      );
      await loadSessionRecords(inspectingSessionId);
      await loadSessions();
      setNotice(`Đã đổi trạng thái của ${record.full_name} thành ${newStatus}.`);
    } catch (e: any) {
      setError(e?.message || "Không thể cập nhật trạng thái.");
    }
  };

  const handleReviewLeaveRequest = async (
    sessionId: string,
    studentId: string,
    action: "APPROVE" | "REJECT"
  ) => {
    try {
      await attendanceService.reviewLeaveRequest(sessionId, studentId, action);
      await loadLeaveRequests();
      setNotice(action === "APPROVE" ? "Đã duyệt nghỉ phép." : "Đã từ chối nghỉ phép.");
    } catch (e: any) {
      setError(e?.message || "Không thể xử lý đơn nghỉ phép.");
    }
  };

  const handleExportExcel = async () => {
    const token = useAuthStore.getState().accessToken;
    const response = await fetch(attendanceService.exportUrl(courseId), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      setError("Không xuất được file Excel.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `diem-danh-${courseId}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredSessions = sessions.filter((s) => {
    const matchSearch = s.title.toLowerCase().includes(search.toLowerCase());
    if (statusFilter === "OPEN") return matchSearch && (s.status === "ACTIVE" || s.status === "OPEN");
    if (statusFilter === "CLOSED") return matchSearch && s.status === "CLOSED";
    return matchSearch;
  });

  const todaySessions = sessions.filter((s) => {
    const sDate = new Date(s.starts_at).toDateString();
    const today = new Date().toDateString();
    return sDate === today;
  });

  const inspectingSession = sessions.find((s) => s.id === inspectingSessionId);

  return (
    <CourseWorkspaceLayout activeSegment="attendance">
      <div className="space-y-6">
        {/* Notice & Error Banners */}
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-danger)]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Đóng thông báo lỗi"
              className="font-bold px-1.5 hover:opacity-75"
            >
              &times;
            </button>
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-4 py-3 text-xs sm:text-sm text-[var(--status-success)]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Đóng thông báo"
              className="font-bold px-1.5 hover:opacity-75"
            >
              &times;
            </button>
          </div>
        )}

        {/* INSTRUCTOR VIEW (Learning Studio) */}
        {instructor ? (
          inspectingSessionId && inspectingSession ? (
            /* LIVE / DETAILED SESSION VIEW */
            <div className="space-y-6">
              {/* Back to list & Session Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectingSessionId(null);
                      setActiveSession(null);
                    }}
                    className="mb-1 inline-block text-xs font-semibold text-[var(--color-sky-link)] hover:underline"
                  >
                    &larr; Quay lại danh sách phiên điểm danh
                  </button>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)]">
                    {inspectingSession.title} ({new Date(inspectingSession.starts_at).toLocaleDateString("vi-VN")})
                  </h1>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Mã PIN điểm danh:{" "}
                    <strong translate="no" className="font-mono tabular-nums text-[var(--ink-primary)]">
                      {activeSession?.pin || "—"}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                    onClick={handleExportExcel}
                  >
                    Export Excel (.xls)
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="h-4 w-4" />}
                    onClick={handleExportExcel}
                  >
                    Export CSV (.csv)
                  </Button>
                </div>
              </div>

              {/* KPI Cards Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Large PIN Card */}
                <div className="relative overflow-hidden flex flex-col items-center justify-center rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--color-navy)] p-6 text-center text-[var(--ink-on-navy)] shadow-[var(--shadow-xs)]">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-sky-ice)]">
                    <DoodleIcon name="stars" size={16} className="text-[var(--color-sunshine)]" />
                    <span>MÃ PIN ĐIỂM DANH</span>
                  </div>
                  <div
                    translate="no"
                    className="my-3 font-mono text-5xl font-extrabold tracking-widest tabular-nums text-[var(--color-sunshine)]"
                  >
                    {activeSession?.pin || "------"}
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--color-sky-mist)]">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Còn lại: {Math.floor(remainingTime / 60)}:
                      {(remainingTime % 60).toString().padStart(2, "0")}
                    </span>
                  </div>
                </div>

                {/* Stats Card */}
                <div className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-6 shadow-[var(--shadow-xs)] md:col-span-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                      Thống kê điểm danh
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      Lớp có tổng số{" "}
                      <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                        {inspectingSession.student_count || records.length}
                      </strong>{" "}
                      sinh viên. Các chỉ số được tự động cập nhật.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-4 pt-4 text-center">
                    <div className="rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] p-3">
                      <div className="font-mono text-3xl font-bold tabular-nums text-[var(--status-success)]">
                        {inspectingSession.present_count ?? 0}
                      </div>
                      <div className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                        Đã điểm danh
                      </div>
                    </div>
                    <div className="rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] p-3">
                      <div className="font-mono text-3xl font-bold tabular-nums text-[var(--status-danger)]">
                        {(inspectingSession.student_count ?? 0) -
                          (inspectingSession.present_count ?? 0)}
                      </div>
                      <div className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                        Vắng mặt
                      </div>
                    </div>
                    <div className="rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] p-3">
                      <div className="font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
                        {(inspectingSession.student_count ?? 0) > 0
                          ? Math.round(
                              ((inspectingSession.present_count ?? 0) /
                                (inspectingSession.student_count ?? 1)) *
                                100
                            )
                          : 0}
                        %
                      </div>
                      <div className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                        Tỉ lệ tham gia
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR Presentation Card */}
              {activeSession && (
                <div className="flex flex-col sm:flex-row items-center gap-6 rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-canvas)] p-6 shadow-[var(--shadow-xs)]">
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-3 shadow-[var(--shadow-xs)]">
                    <QRCodeSVG value={activeSession.qr_payload} size={160} level="H" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[var(--ink-primary)]">
                      <QrCode className="h-4 w-4 text-[var(--ink-solar-text)]" />
                      <span>Điểm danh bằng mã QR</span>
                    </h3>
                    <ol className="list-inside list-decimal space-y-1 text-xs text-[var(--ink-secondary)]">
                      <li>Chiếu mã này lên màn hình lớp (bấm vào mã để phóng to).</li>
                      <li>Sinh viên mở camera điện thoại, quét mã và bấm vào đường dẫn hiện ra.</li>
                      <li>Sinh viên đã đăng nhập sẽ được điểm danh ngay, không cần nhập PIN hay bật GPS.</li>
                    </ol>
                    <p className="text-xs font-semibold text-[var(--ink-solar-text)]">
                      Mã đổi sau{" "}
                      <strong className="font-mono tabular-nums">{qrRotationsLeft}</strong> giây, nên ảnh chụp gửi cho bạn ở ngoài lớp sẽ nhanh chóng hết hạn.
                    </p>
                    <Button
                      variant="navy"
                      size="sm"
                      leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
                      onClick={() => setIsQrModalOpen(true)}
                      className="mt-2"
                    >
                      Phóng to để chiếu
                    </Button>
                  </div>
                </div>
              )}

              {/* Live Roster Table (Clean — Zero Doodles) */}
              <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                      Danh sách sinh viên trong lớp ({records.length} sinh viên)
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Giảng viên có thể tùy ý thay đổi trạng thái điểm danh của sinh viên bất cứ lúc nào.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] bg-[var(--color-sky-whisper)] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                        <th className="px-4 py-3">SINH VIÊN</th>
                        <th className="px-4 py-3">MSSV / EMAIL</th>
                        <th className="px-4 py-3">PHƯƠNG THỨC</th>
                        <th className="px-4 py-3">THỜI GIAN ĐIỂM DANH</th>
                        <th className="px-4 py-3 text-right">TRẠNG THÁI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
                      {records.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[var(--ink-secondary)]">
                            Chưa có dữ liệu sinh viên trong phiên này.
                          </td>
                        </tr>
                      ) : (
                        records.map((r) => (
                          <tr
                            key={r.user_id}
                            className="transition-colors hover:bg-[var(--color-sky-whisper)]"
                          >
                            <td className="px-4 py-3 font-semibold text-[var(--ink-primary)]">
                              {r.full_name}
                            </td>
                            <td className="px-4 py-3 text-[var(--ink-secondary)]">{r.email}</td>
                            <td className="px-4 py-3 text-[var(--ink-secondary)]">
                              {r.check_in_method ? (
                                <Badge variant="neutral">
                                  <span className="font-mono text-[11px]">
                                    {r.check_in_method}
                                  </span>
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-[var(--ink-secondary)]">
                              {r.checked_in_at
                                ? new Date(r.checked_in_at).toLocaleTimeString("vi-VN")
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <select
                                value={r.status}
                                aria-label={`Trạng thái điểm danh của ${r.full_name}`}
                                onChange={(e) =>
                                  handleUpdateStudentStatus(r, e.target.value as AttendanceStatus)
                                }
                                className={`rounded-[var(--radius-sm)] border p-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25 ${
                                  r.status === "PRESENT"
                                    ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]"
                                    : r.status === "LATE"
                                      ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                                      : r.status === "ABSENT_EXCUSED"
                                        ? "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info)]"
                                        : "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]"
                                }`}
                              >
                                <option value="PRESENT">Có mặt</option>
                                <option value="LATE">Đi muộn</option>
                                <option value="ABSENT_EXCUSED">Vắng có phép</option>
                                <option value="ABSENT_UNEXCUSED">Vắng không phép</option>
                              </select>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* SESSIONS LIST & CREATE FORM */
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)]">
                    Quản Lý Điểm Danh Buổi Học
                  </h1>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    Tạo phiên điểm danh trực tiếp qua mã QR/PIN động hoặc điểm danh bù cho các buổi đã trôi qua.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                    onClick={handleExportExcel}
                  >
                    Xuất Excel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="h-4 w-4" />}
                    onClick={handleExportExcel}
                  >
                    Xuất CSV
                  </Button>
                </div>
              </div>

              {/* 2-Column Learning Studio Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Create Session Form */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]">
                    <h2 className="border-b border-[var(--border-subtle)] pb-2.5 font-display text-sm font-bold text-[var(--ink-primary)]">
                      Tạo phiên điểm danh mới
                    </h2>

                    {/* Mode Toggle: Live vs Past */}
                    <div>
                      <span className="mb-1.5 block text-xs font-semibold text-[var(--ink-secondary)]">
                        Thời điểm điểm danh
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCreationMode("LIVE")}
                          className={`btn-tactile rounded-[var(--radius-md)] border p-2 text-xs font-semibold transition-colors ${
                            creationMode === "LIVE"
                              ? "border-[var(--color-solar)] bg-[var(--status-warning-bg)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                              : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--color-sky-whisper)]"
                          }`}
                        >
                          Trực tiếp (Hiện tại)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreationMode("PAST")}
                          className={`btn-tactile rounded-[var(--radius-md)] border p-2 text-xs font-semibold transition-colors ${
                            creationMode === "PAST"
                              ? "border-[var(--color-solar)] bg-[var(--status-warning-bg)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                              : "border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--color-sky-whisper)]"
                          }`}
                        >
                          Ngày đã trôi qua
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleCreateSession} className="space-y-3.5">
                      {creationMode === "PAST" && (
                        <div>
                          <label
                            htmlFor="attendance-past-date"
                            className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                          >
                            Chọn ngày/giờ điểm danh bù *
                          </label>
                          <input
                            id="attendance-past-date"
                            type="datetime-local"
                            required
                            value={pastDate}
                            onChange={(e) => setPastDate(e.target.value)}
                            className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-2.5 text-xs text-[var(--ink-primary)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
                          />
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="attendance-session-title"
                          className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                        >
                          Tên phiên điểm danh *
                        </label>
                        <input
                          id="attendance-session-title"
                          type="text"
                          required
                          value={sessionTitle}
                          onChange={(e) => setSessionTitle(e.target.value)}
                          placeholder="VD: Điểm danh buổi 6 (27/11/2026)"
                          className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
                        />
                      </div>

                      {creationMode === "LIVE" && (
                        <div>
                          <label
                            htmlFor="attendance-valid-minutes"
                            className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                          >
                            Thời gian làm hiệu lực (phút)
                          </label>
                          <select
                            id="attendance-valid-minutes"
                            value={validMinutes}
                            onChange={(e) => setValidMinutes(Number(e.target.value))}
                            className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-2.5 text-xs text-[var(--ink-primary)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
                          >
                            <option value={5}>5 phút</option>
                            <option value={10}>10 phút</option>
                            <option value={15}>15 phút</option>
                            <option value={30}>30 phút</option>
                          </select>
                        </div>
                      )}

                      <Button
                        type="submit"
                        variant="primary"
                        loading={isSubmittingSession}
                        className="w-full"
                      >
                        {isSubmittingSession ? "Đang mở…" : "Bắt đầu điểm danh"}
                      </Button>
                    </form>
                  </div>
                </div>

                {/* Right Column: Sessions History & Leave Requests Queue */}
                <div className="lg:col-span-8 space-y-4">
                  {/* Underline Tabs */}
                  <div
                    role="tablist"
                    className="flex flex-wrap items-center gap-4 border-b border-[var(--border-subtle)]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "today"}
                      onClick={() => setActiveTab("today")}
                      className={`border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
                        activeTab === "today"
                          ? "border-[var(--color-solar)] text-[var(--ink-primary)]"
                          : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Điểm danh hôm nay ({todaySessions.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "history"}
                      onClick={() => setActiveTab("history")}
                      className={`border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
                        activeTab === "history"
                          ? "border-[var(--color-solar)] text-[var(--ink-primary)]"
                          : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      Lịch sử toàn môn ({sessions.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "leave_requests"}
                      onClick={() => setActiveTab("leave_requests")}
                      className={`flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
                        activeTab === "leave_requests"
                          ? "border-[var(--color-solar)] text-[var(--ink-primary)]"
                          : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <span>Hàng đợi xin nghỉ phép</span>
                      {leaveRequests.length > 0 && (
                        <Badge variant="danger">
                          <span className="font-mono tabular-nums">{leaveRequests.length}</span>
                        </Badge>
                      )}
                    </button>
                  </div>

                  {/* Tab 1: Today Sessions */}
                  {activeTab === "today" && (
                    <div className="space-y-3">
                      {todaySessions.length === 0 ? (
                        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-default)] bg-[var(--color-canvas)] p-8 text-center text-xs text-[var(--ink-secondary)]">
                          Hôm nay chưa có phiên điểm danh nào. Bạn có thể bấm “Bắt đầu điểm danh” ở cột bên trái để mở phiên mới.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {todaySessions.map((s) => (
                            <div
                              key={s.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-4 shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--color-cerulean)]"
                            >
                              <div>
                                <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                                  {s.title}
                                </h3>
                                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
                                  <span className="font-mono tabular-nums">
                                    Thời gian: {new Date(s.starts_at).toLocaleTimeString("vi-VN")}
                                  </span>
                                  <span>
                                    Có mặt:{" "}
                                    <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                                      {s.present_count ?? 0}/{s.student_count ?? 0}
                                    </strong>
                                  </span>
                                  <span>
                                    Vắng:{" "}
                                    <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                                      {(s.student_count ?? 0) - (s.present_count ?? 0)}
                                    </strong>
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <Badge
                                  variant={
                                    s.status === "ACTIVE" || s.status === "OPEN"
                                      ? "success"
                                      : "warning"
                                  }
                                >
                                  {s.status === "ACTIVE" || s.status === "OPEN"
                                    ? "Đang mở"
                                    : "Đã đóng"}
                                </Badge>

                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setInspectingSessionId(s.id);
                                    void loadSessionRecords(s.id);
                                  }}
                                >
                                  Chi tiết &amp; Đổi trạng thái
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Sessions History List */}
                  {activeTab === "history" && (
                    <div className="space-y-3">
                      {/* Search & Filter Toolbar */}
                      <div className="flex flex-col sm:flex-row items-center gap-2">
                        <div className="relative w-full flex-1">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                          <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tìm kiếm theo tên phiên…"
                            className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] pl-9 pr-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
                          />
                        </div>
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="min-h-[40px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--color-focus)] focus:outline-none"
                        >
                          <option value="ALL">Tất cả trạng thái</option>
                          <option value="OPEN">Đang mở</option>
                          <option value="CLOSED">Đã đóng</option>
                        </select>
                      </div>

                      {/* Sessions Cards */}
                      {filteredSessions.length === 0 ? (
                        <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-8 text-center text-xs text-[var(--ink-secondary)]">
                          Chưa có phiên điểm danh nào.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {filteredSessions.map((s) => (
                            <div
                              key={s.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-4 shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--color-cerulean)]"
                            >
                              <div>
                                <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                                  {s.title}
                                </h3>
                                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
                                  <span className="font-mono tabular-nums">
                                    Ngày điểm danh: {new Date(s.starts_at).toLocaleString("vi-VN")}
                                  </span>
                                  <span>
                                    Có mặt:{" "}
                                    <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                                      {s.present_count ?? 0}/{s.student_count ?? 0}
                                    </strong>
                                  </span>
                                  <span>
                                    Vắng:{" "}
                                    <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                                      {(s.student_count ?? 0) - (s.present_count ?? 0)}
                                    </strong>
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <Badge
                                  variant={
                                    s.status === "ACTIVE" || s.status === "OPEN"
                                      ? "success"
                                      : "warning"
                                  }
                                >
                                  {s.status === "ACTIVE" || s.status === "OPEN"
                                    ? "Đang mở"
                                    : "Hết hạn"}
                                </Badge>

                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setInspectingSessionId(s.id);
                                    void loadSessionRecords(s.id);
                                  }}
                                >
                                  Chi tiết
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 3: Leave Requests Queue (Clean Table — Zero Doodles) */}
                  {activeTab === "leave_requests" && (
                    <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]">
                      <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                        Đơn xin nghỉ phép chờ duyệt ({leaveRequests.length})
                      </h2>
                      <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[var(--border-default)] bg-[var(--color-sky-whisper)] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                              <th className="px-3 py-2.5">SINH VIÊN</th>
                              <th className="px-3 py-2.5">BUỔI HỌC</th>
                              <th className="px-3 py-2.5">LÝ DO</th>
                              <th className="px-3 py-2.5">MINH CHỨNG</th>
                              <th className="px-3 py-2.5 text-right">DUYỆT</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
                            {leaveRequests.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-[var(--ink-secondary)]">
                                  Hiện không có đơn xin nghỉ phép nào cần xử lý.
                                </td>
                              </tr>
                            ) : (
                              leaveRequests.map((lr) => (
                                <tr
                                  key={lr.id || `${lr.session_id}-${lr.student_id}`}
                                  className="hover:bg-[var(--color-sky-whisper)]"
                                >
                                  <td className="px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                                    {lr.student_name}
                                  </td>
                                  <td className="px-3 py-2.5 text-[var(--ink-secondary)]">
                                    {lr.session_title}
                                  </td>
                                  <td className="px-3 py-2.5 text-[var(--ink-primary)]">
                                    {lr.reason}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    {lr.file_url ? (
                                      <a
                                        href={lr.file_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center gap-1 font-semibold text-[var(--color-sky-link)] hover:underline"
                                      >
                                        <FileText className="h-3.5 w-3.5" />
                                        <span>Xem tệp</span>
                                      </a>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleReviewLeaveRequest(
                                          lr.session_id,
                                          lr.student_id,
                                          "APPROVE"
                                        )
                                      }
                                      className="rounded-[var(--radius-sm)] bg-[var(--status-success)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
                                    >
                                      Duyệt (Có phép)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleReviewLeaveRequest(
                                          lr.session_id,
                                          lr.student_id,
                                          "REJECT"
                                        )
                                      }
                                      className="rounded-[var(--radius-sm)] bg-[var(--status-danger)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
                                    >
                                      Từ chối
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        ) : (
          /* STUDENT VIEW (Assessment Workspace — Focused Check-in & History) */
          <div className="mx-auto max-w-2xl space-y-6">
            <div className="relative overflow-hidden space-y-4 rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-gradient-to-b from-[var(--color-sky-ice)]/65 via-[var(--color-canvas)] to-[var(--color-canvas)] p-6 sm:p-7 text-center shadow-[var(--shadow-sm)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-5 top-4 hidden opacity-80 sm:block"
              >
                <RoughDoodle variant="sparkle" size={34} className="text-[var(--color-solar)]" />
              </div>
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--color-cerulean)] shadow-xs">
                <DoodleIcon name="clipboard-check" size={26} />
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)]">
                Điểm Danh Buổi Học
              </h1>
              <p className="text-xs text-[var(--ink-secondary)]">
                Nhập mã PIN 6 số hiển thị trên máy chiếu của giảng viên hoặc quét mã QR.
              </p>

              <div className="mx-auto max-w-xs space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  aria-label="Nhập mã PIN 6 số"
                  value={studentPin}
                  onChange={(e) =>
                    setStudentPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="Nhập PIN 6 số"
                  className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-sky-whisper)] p-3 text-center font-mono text-3xl font-bold tracking-widest tabular-nums text-[var(--ink-primary)] placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
                />

                {/* Interactive 6-digit PIN progress dots */}
                <div aria-hidden="true" className="flex items-center justify-center gap-2 py-0.5">
                  {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <span
                      key={idx}
                      className={`h-2 w-2 rounded-full transition-all duration-150 ${
                        idx < studentPin.length
                          ? studentPin.length === 6
                            ? "scale-110 bg-[var(--color-solar)]"
                            : "scale-110 bg-[var(--color-cerulean)]"
                          : "bg-[var(--border-default)]"
                      }`}
                    />
                  ))}
                </div>

                <Button
                  type="button"
                  variant="primary"
                  disabled={studentPin.length !== 6}
                  className="w-full"
                  onClick={async () => {
                    const openSession = sessions.find(
                      (s) => s.status === "ACTIVE" || s.status === "OPEN"
                    );
                    if (!openSession) {
                      setError("Hiện không có phiên điểm danh nào đang mở.");
                      return;
                    }
                    try {
                      await attendanceService.checkIn(openSession.id, "PIN", studentPin);
                      setNotice("Điểm danh thành công!");
                      setStudentPin("");
                      await loadSessions();
                    } catch (e: any) {
                      setError(e?.message || "Mã PIN không chính xác hoặc đã hết hạn.");
                    }
                  }}
                >
                  Xác nhận PIN
                </Button>
              </div>
            </div>

            {/* Student Attendance History (Clean Table) */}
            <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-6 shadow-[var(--shadow-xs)]">
              <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                Lịch sử điểm danh của bạn ({sessions.length} buổi)
              </h2>
              <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--color-sky-whisper)] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                      <th className="px-3 py-2.5">BUỔI HỌC</th>
                      <th className="px-3 py-2.5">NGÀY ĐIỂM DANH</th>
                      <th className="px-3 py-2.5 text-right">KẾT QUẢ CỦA BẠN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-medium">
                    {sessions.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-[var(--ink-secondary)]">
                          Chưa có phiên điểm danh nào trong môn học này.
                        </td>
                      </tr>
                    ) : (
                      sessions.map((s) => (
                        <tr key={s.id} className="hover:bg-[var(--color-sky-whisper)]">
                          <td className="px-3 py-2.5 font-semibold text-[var(--ink-primary)]">
                            {s.title}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-[var(--ink-secondary)]">
                            {new Date(s.starts_at).toLocaleString("vi-VN")}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Badge
                              variant={
                                s.my_status === "PRESENT"
                                  ? "success"
                                  : s.my_status === "LATE"
                                    ? "warning"
                                    : s.my_status === "ABSENT_EXCUSED"
                                      ? "info"
                                      : s.status === "ACTIVE" || s.status === "OPEN"
                                        ? "neutral"
                                        : "danger"
                              }
                            >
                              {s.my_status === "PRESENT"
                                ? "Có mặt"
                                : s.my_status === "LATE"
                                  ? "Đi muộn"
                                  : s.my_status === "ABSENT_EXCUSED"
                                    ? "Vắng có phép"
                                    : s.status === "ACTIVE" || s.status === "OPEN"
                                      ? "Chưa điểm danh"
                                      : "Vắng không phép"}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Leave Request Form */}
            <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-6 shadow-[var(--shadow-xs)]">
              <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                Gửi đơn xin nghỉ phép buổi học
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Nếu bạn bị ốm hoặc có việc đột xuất, hãy chọn buổi học và gửi đơn kèm minh chứng (giấy khám bệnh, minh chứng…) để giảng viên duyệt.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!leaveSessionId || !leaveReason) return;
                  setSubmittingLeave(true);
                  try {
                    await attendanceService.submitLeaveRequest(leaveSessionId, leaveReason);
                    setNotice("Đã gửi đơn xin nghỉ phép đến giảng viên.");
                    setLeaveReason("");
                  } catch (e: any) {
                    setError(e?.message || "Không thể gửi đơn xin nghỉ phép.");
                  } finally {
                    setSubmittingLeave(false);
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label
                    htmlFor="leave-session-select"
                    className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Chọn buổi học *
                  </label>
                  <select
                    id="leave-session-select"
                    value={leaveSessionId}
                    onChange={(e) => setLeaveSessionId(e.target.value)}
                    required
                    className="min-h-[40px] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-2.5 text-xs text-[var(--ink-primary)] focus:border-[var(--color-focus)] focus:outline-none"
                  >
                    <option value="">-- Chọn phiên điểm danh --</option>
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({new Date(s.starts_at).toLocaleDateString("vi-VN")})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="leave-reason-input"
                    className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    Lý do nghỉ phép *
                  </label>
                  <textarea
                    id="leave-reason-input"
                    rows={2}
                    required
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Lý do xin nghỉ…"
                    className="w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none"
                  />
                </div>
                <Button type="submit" variant="navy" size="sm" loading={submittingLeave}>
                  {submittingLeave ? "Đang gửi…" : "Gửi đơn nghỉ phép"}
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* QR Code Fullscreen Dialog */}
        <Dialog
          isOpen={Boolean(isQrModalOpen && activeSession)}
          onClose={() => setIsQrModalOpen(false)}
          title="Mã QR điểm danh buổi học"
          subtitle="Mã tự làm mới sau 30 giây để chống gian lận"
          maxWidth="sm"
          footer={
            <Button variant="navy" className="w-full" onClick={() => setIsQrModalOpen(false)}>
              Đóng cửa sổ
            </Button>
          }
        >
          {activeSession && (
            <div className="space-y-4 text-center">
              <div className="inline-block rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-3">
                <QRCodeSVG value={activeSession.qr_payload} size={240} level="H" />
              </div>
              <div
                translate="no"
                className="font-mono text-4xl font-extrabold tracking-widest tabular-nums text-[var(--ink-primary)]"
              >
                {activeSession.pin}
              </div>
            </div>
          )}
        </Dialog>
      </div>
    </CourseWorkspaceLayout>
  );
};
