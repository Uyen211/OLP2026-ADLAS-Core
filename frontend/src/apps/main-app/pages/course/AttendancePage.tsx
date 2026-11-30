/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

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
import {
  attendanceService,
  type AttendanceCredential,
  type AttendanceRecord,
  type AttendanceSession,
  type AttendanceStatus,
} from "../../../../services/attendanceService";
import { useAuthStore } from "../../../../stores/authStore";
import { CourseSubNav } from "../../layouts/CourseSubNav";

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
    <div className="min-h-screen bg-[#ffffff] text-[#0F2236] flex flex-col">
      {courseId && <CourseSubNav courseId={courseId} activeSegment="attendance" />}

      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Notice & Error Banners */}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-500" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError("")} className="text-rose-500 font-bold">&times;</button>
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs sm:text-sm text-emerald-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span>{notice}</span>
            </div>
            <button onClick={() => setNotice("")} className="text-emerald-500 font-bold">&times;</button>
          </div>
        )}

        {/* ============================================================ */}
        {/* INSTRUCTOR VIEW (Images 5 & 6) */}
        {/* ============================================================ */}
        {instructor ? (
          inspectingSessionId && inspectingSession ? (
            /* SCREEN B: LIVE / DETAILED SESSION VIEW (Matching Image 6) */
            <div className="space-y-6">
              {/* Back to list & Session Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#539189]/15 pb-4">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectingSessionId(null);
                      setActiveSession(null);
                    }}
                    className="text-xs font-semibold text-[#a15809] hover:underline mb-1 inline-block"
                  >
                    &larr; Quay lại danh sách phiên điểm danh
                  </button>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0f2236]">
                    {inspectingSession.title} ({new Date(inspectingSession.starts_at).toLocaleDateString("vi-VN")})
                  </h1>
                  <p className="text-xs text-slate-500">
                    Mã PIN điểm danh: <strong>{activeSession?.pin || "—"}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#539189] text-white hover:bg-[#539189]/90 shadow-sm transition-all"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>Export Excel (.xls)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-all"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export CSV (.csv)</span>
                  </button>
                </div>
              </div>

              {/* KPI Cards Row (Matching Image 6) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Large PIN Card */}
                <div className="rounded-2xl border border-[#539189]/20 bg-[#0f2236] text-white p-6 shadow-sm flex flex-col justify-center items-center text-center">
                  <span className="text-xs uppercase font-semibold text-slate-300 tracking-wider">
                    MÃ PIN ĐIỂM DANH
                  </span>
                  <div className="text-5xl font-extrabold tracking-widest my-3 font-mono text-[#dda547]">
                    {activeSession?.pin || "649015"}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-300">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Còn lại: {Math.floor(remainingTime / 60)}:{(remainingTime % 60).toString().padStart(2, "0")}</span>
                  </div>
                </div>

                {/* Stats Card */}
                <div className="md:col-span-2 rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-[#0f2236]">Thống kê điểm danh</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Lớp có tổng số <strong>{inspectingSession.student_count || records.length}</strong> sinh viên. Các chỉ số được tự động cập nhật.
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center pt-4">
                    <div>
                      <div className="text-3xl font-extrabold text-emerald-600">
                        {inspectingSession.present_count ?? 0}
                      </div>
                      <div className="text-xs text-slate-500 font-medium mt-1">Đã điểm danh</div>
                    </div>
                    <div>
                      <div className="text-3xl font-extrabold text-rose-500">
                        {(inspectingSession.student_count ?? 0) - (inspectingSession.present_count ?? 0)}
                      </div>
                      <div className="text-xs text-slate-500 font-medium mt-1">Vắng mặt</div>
                    </div>
                    <div>
                      <div className="text-3xl font-extrabold text-[#0f2236]">
                        {(inspectingSession.student_count ?? 0) > 0
                          ? Math.round(((inspectingSession.present_count ?? 0) / (inspectingSession.student_count ?? 1)) * 100)
                          : 0}%
                      </div>
                      <div className="text-xs text-slate-500 font-medium mt-1">Tỉ lệ tham gia</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR Presentation Card */}
              {activeSession && (
                <div className="rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm flex flex-col sm:flex-row items-center gap-6">
                  <div className="p-3 rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <QRCodeSVG value={activeSession.qr_payload} size={160} level="H" />
                  </div>
                  <div className="space-y-2 flex-1">
                    <h4 className="font-bold text-sm text-[#0f2236] flex items-center gap-2">
                      <QrCode className="h-4 w-4 text-[#a15809]" />
                      <span>Điểm danh bằng mã QR</span>
                    </h4>
                    <ol className="text-xs text-slate-600 space-y-1 list-decimal list-inside">
                      <li>Chiếu mã này lên màn hình lớp (bấm vào mã để phóng to).</li>
                      <li>Sinh viên mở camera điện thoại, quét mã và bấm vào đường dẫn hiện ra.</li>
                      <li>Sinh viên đã đăng nhập sẽ được điểm danh ngay, không cần nhập PIN hay bật GPS.</li>
                    </ol>
                    <p className="text-xs font-semibold text-[#a15809]">
                      Mã đổi sau <strong>{qrRotationsLeft}</strong> giây, nên ảnh chụp gửi cho bạn ở ngoài lớp sẽ nhanh chóng hết hạn.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsQrModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0f2236] text-white hover:bg-slate-800 transition-all mt-2"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Phóng to để chiếu</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Live Roster Table - Instructor can freely toggle attendance status */}
              <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-[#539189]/15 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-[#0f2236]">
                      Danh sách sinh viên trong lớp ({records.length} sinh viên)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Giảng viên có thể tùy ý thay đổi trạng thái điểm danh của sinh viên bất cứ lúc nào.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                        <th className="py-3 px-4">SINH VIÊN</th>
                        <th className="py-3 px-4">MSSV / EMAIL</th>
                        <th className="py-3 px-4">PHƯƠNG THỨC</th>
                        <th className="py-3 px-4">THỜI GIAN ĐIỂM DANH</th>
                        <th className="py-3 px-4 text-right">TRẠNG THÁI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {records.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            Chưa có dữ liệu sinh viên trong phiên này.
                          </td>
                        </tr>
                      ) : (
                        records.map((r) => (
                          <tr key={r.user_id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-bold text-slate-900">{r.full_name}</td>
                            <td className="py-3 px-4 text-slate-600">{r.email}</td>
                            <td className="py-3 px-4 text-slate-500">
                              {r.check_in_method ? (
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                                  {r.check_in_method}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-500">
                              {r.checked_in_at ? new Date(r.checked_in_at).toLocaleTimeString("vi-VN") : "—"}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <select
                                value={r.status}
                                onChange={(e) =>
                                  handleUpdateStudentStatus(r, e.target.value as AttendanceStatus)
                                }
                                className={`text-xs font-bold rounded-lg border p-1.5 focus:outline-none ${
                                  r.status === "PRESENT"
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                    : r.status === "LATE"
                                    ? "bg-amber-50 text-amber-800 border-amber-300"
                                    : r.status === "ABSENT_EXCUSED"
                                    ? "bg-sky-50 text-sky-800 border-sky-300"
                                    : "bg-rose-50 text-rose-800 border-rose-300"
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
            /* SCREEN A: SESSIONS LIST & CREATE FORM (Matching Image 5) */
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#539189]/15 pb-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0f2236]">
                    Quản Lý Điểm Danh Buổi Học
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tạo phiên điểm danh trực tiếp qua mã QR/PIN động hoặc điểm danh bù cho các buổi đã trôi qua.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#539189] text-white hover:bg-[#539189]/90 shadow-sm transition-all"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>Xuất Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-all"
                  >
                    <Download className="h-4 w-4" />
                    <span>Xuất CSV</span>
                  </button>
                </div>
              </div>

              {/* 2-Column Layout (Matching Image 5) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Create Session Form (col-span-4) */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4">
                    <h3 className="font-bold text-sm text-[#0f2236] border-b border-[#539189]/15 pb-2.5">
                      Tạo phiên điểm danh mới
                    </h3>

                    {/* Mode Toggle: Live vs Past */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Thời điểm điểm danh
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCreationMode("LIVE")}
                          className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                            creationMode === "LIVE"
                              ? "border-[#a15809] bg-[#fffdf5] text-[#a15809] shadow-sm"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          Trực tiếp (Hiện tại)
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreationMode("PAST")}
                          className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                            creationMode === "PAST"
                              ? "border-[#a15809] bg-[#fffdf5] text-[#a15809] shadow-sm"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          Ngày đã trôi qua
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleCreateSession} className="space-y-3.5">
                      {creationMode === "PAST" && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Chọn ngày/giờ điểm danh bù *
                          </label>
                          <input
                            type="datetime-local"
                            required
                            value={pastDate}
                            onChange={(e) => setPastDate(e.target.value)}
                            className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Tên phiên điểm danh *
                        </label>
                        <input
                          type="text"
                          required
                          value={sessionTitle}
                          onChange={(e) => setSessionTitle(e.target.value)}
                          placeholder="VD: Điểm danh buổi 6 (27/11/2026)"
                          className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
                        />
                      </div>

                      {creationMode === "LIVE" && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Thời gian làm hiệu lực (phút)
                          </label>
                          <select
                            value={validMinutes}
                            onChange={(e) => setValidMinutes(Number(e.target.value))}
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
                        className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#0f2236] text-white hover:bg-slate-800 transition-all shadow-sm"
                      >
                        {isSubmittingSession ? "Đang mở..." : "Bắt đầu điểm danh"}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Right Column: Sessions History & Leave Requests Queue (col-span-8) */}
                <div className="lg:col-span-8 space-y-4">
                  {/* Tabs: Today vs Full History vs Leave Requests */}
                  <div className="flex items-center justify-between border-b border-[#539189]/15 pb-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab("today")}
                        className={`text-sm font-bold pb-2 border-b-2 transition-all ${
                          activeTab === "today"
                            ? "border-[#a15809] text-[#a15809]"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        Điểm danh hôm nay ({todaySessions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("history")}
                        className={`text-sm font-bold pb-2 border-b-2 transition-all ${
                          activeTab === "history"
                            ? "border-[#a15809] text-[#a15809]"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        Lịch sử toàn môn ({sessions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("leave_requests")}
                        className={`text-sm font-bold pb-2 border-b-2 transition-all flex items-center gap-1.5 ${
                          activeTab === "leave_requests"
                            ? "border-[#a15809] text-[#a15809]"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <span>Hàng đợi xin nghỉ phép</span>
                        {leaveRequests.length > 0 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.2 text-[10px] font-bold text-rose-700">
                            {leaveRequests.length}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Tab 1: Today Sessions */}
                  {activeTab === "today" && (
                    <div className="space-y-3">
                      {todaySessions.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                          Hôm nay chưa có phiên điểm danh nào. Bạn có thể bấm "Bắt đầu điểm danh" ở cột bên trái để mở phiên mới.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {todaySessions.map((s) => (
                            <div
                              key={s.id}
                              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#539189]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div>
                                <h4 className="font-bold text-sm text-[#0f2236]">{s.title}</h4>
                                <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                                  <span>Thời gian: {new Date(s.starts_at).toLocaleTimeString("vi-VN")}</span>
                                  <span>Có mặt: <strong>{s.present_count ?? 0}/{s.student_count ?? 0}</strong></span>
                                  <span>Vắng: <strong>{(s.student_count ?? 0) - (s.present_count ?? 0)}</strong></span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                                    s.status === "ACTIVE" || s.status === "OPEN"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {s.status === "ACTIVE" || s.status === "OPEN" ? "Đang mở" : "Đã đóng"}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectingSessionId(s.id);
                                    void loadSessionRecords(s.id);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-[#539189] bg-[#539189]/10 text-xs font-semibold text-[#539189] hover:bg-[#539189]/20"
                                >
                                  Chi tiết & Đổi trạng thái
                                </button>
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
                        <div className="relative flex-1 w-full">
                          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Tìm kiếm theo tên phiên..."
                            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-[#539189] focus:outline-none"
                          />
                        </div>
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="text-xs rounded-xl border border-slate-300 p-2 focus:border-[#539189] focus:outline-none"
                        >
                          <option value="ALL">Tất cả trạng thái</option>
                          <option value="OPEN">Đang mở</option>
                          <option value="CLOSED">Đã đóng</option>
                        </select>
                      </div>

                      {/* Sessions Cards */}
                      {filteredSessions.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                          Chưa có phiên điểm danh nào.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {filteredSessions.map((s) => (
                            <div
                              key={s.id}
                              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[#539189]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div>
                                <h4 className="font-bold text-sm text-[#0f2236]">{s.title}</h4>
                                <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                                  <span>Ngày điểm danh: {new Date(s.starts_at).toLocaleString("vi-VN")}</span>
                                  <span>Có mặt: <strong>{s.present_count ?? 0}/{s.student_count ?? 0}</strong></span>
                                  <span>Vắng: <strong>{(s.student_count ?? 0) - (s.present_count ?? 0)}</strong></span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                                    s.status === "ACTIVE" || s.status === "OPEN"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {s.status === "ACTIVE" || s.status === "OPEN" ? "Đang mở" : "Hết hạn"}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectingSessionId(s.id);
                                    void loadSessionRecords(s.id);
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  Chi tiết
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Leave Requests Queue */}
                  {activeTab === "leave_requests" && (
                    <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4">
                      <h3 className="font-bold text-sm text-[#0f2236]">
                        Đơn xin nghỉ phép chờ duyệt ({leaveRequests.length})
                      </h3>
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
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
                            {leaveRequests.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-slate-500">
                                  Hiện không có đơn xin nghỉ phép nào cần xử lý.
                                </td>
                              </tr>
                            ) : (
                              leaveRequests.map((lr) => (
                                <tr key={lr.id || `${lr.session_id}-${lr.student_id}`} className="hover:bg-slate-50/80">
                                  <td className="py-2.5 px-3 font-bold text-slate-900">{lr.student_name}</td>
                                  <td className="py-2.5 px-3 text-slate-600">{lr.session_title}</td>
                                  <td className="py-2.5 px-3 text-slate-700">{lr.reason}</td>
                                  <td className="py-2.5 px-3">
                                    {lr.file_url ? (
                                      <a
                                        href={lr.file_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-[#a15809] hover:underline flex items-center gap-1 font-semibold"
                                      >
                                        <FileText className="h-3 w-3" />
                                        <span>Xem tệp</span>
                                      </a>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right space-x-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleReviewLeaveRequest(lr.session_id, lr.student_id, "APPROVE")}
                                      className="px-2 py-1 rounded bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                                    >
                                      Duyệt (Có phép)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleReviewLeaveRequest(lr.session_id, lr.student_id, "REJECT")}
                                      className="px-2 py-1 rounded bg-rose-600 text-white font-bold text-[10px] hover:bg-rose-700"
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
          /* ============================================================ */
          /* STUDENT VIEW: Check-in, Personal Attendance History & Leave Request */
          /* ============================================================ */
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm space-y-4 text-center">
              <h2 className="text-xl font-bold text-[#0f2236]">Điểm Danh Buổi Học</h2>
              <p className="text-xs text-slate-500">
                Nhập mã PIN 6 số hiển thị trên máy chiếu của giảng viên hoặc quét mã QR.
              </p>

              <div className="max-w-xs mx-auto space-y-3">
                <input
                  type="text"
                  maxLength={6}
                  value={studentPin}
                  onChange={(e) => setStudentPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Nhập PIN 6 số"
                  className="w-full text-center text-3xl font-extrabold font-mono tracking-widest p-3 rounded-xl border border-slate-300 focus:border-[#539189] focus:outline-none"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={studentPin.length !== 6}
                    onClick={async () => {
                      const openSession = sessions.find((s) => s.status === "ACTIVE" || s.status === "OPEN");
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
                    className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-[#a15809] text-white hover:bg-[#a15809]/90 disabled:opacity-50"
                  >
                    Xác nhận PIN
                  </button>
                </div>
              </div>
            </div>

            {/* Student Attendance History */}
            <div className="rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-[#0f2236]">Lịch sử điểm danh của bạn ({sessions.length} buổi)</h3>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                      <th className="py-2.5 px-3">BUỔI HỌC</th>
                      <th className="py-2.5 px-3">NGÀY ĐIỂM DANH</th>
                      <th className="py-2.5 px-3 text-right">KẾT QUẢ CỦA BẠN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {sessions.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-500">
                          Chưa có phiên điểm danh nào trong môn học này.
                        </td>
                      </tr>
                    ) : (
                      sessions.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{s.title}</td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {new Date(s.starts_at).toLocaleString("vi-VN")}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                s.my_status === "PRESENT"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : s.my_status === "LATE"
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : s.my_status === "ABSENT_EXCUSED"
                                  ? "bg-sky-50 text-sky-700 border border-sky-200"
                                  : s.status === "ACTIVE" || s.status === "OPEN"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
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
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Leave Request Form */}
            <div className="rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm space-y-3">
              <h3 className="font-bold text-sm text-[#0f2236]">Gửi đơn xin nghỉ phép buổi học</h3>
              <p className="text-xs text-slate-500">
                Nếu bạn bị ốm hoặc có việc đột xuất, hãy chọn buổi học và gửi đơn kèm minh chứng (giấy khám bệnh, minh chứng...) để giảng viên duyệt.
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Chọn buổi học *</label>
                  <select
                    value={leaveSessionId}
                    onChange={(e) => setLeaveSessionId(e.target.value)}
                    required
                    className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Lý do nghỉ phép *</label>
                  <textarea
                    rows={2}
                    required
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Lý do xin nghỉ..."
                    className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="px-4 py-2 rounded-xl font-bold text-xs bg-[#0f2236] text-white hover:bg-slate-800"
                >
                  {submittingLeave ? "Đang gửi..." : "Gửi đơn nghỉ phép"}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* QR Code Fullscreen Modal */}
      {isQrModalOpen && activeSession && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-6 text-white"
        >
          <div className="bg-white p-6 rounded-3xl text-center text-slate-900 max-w-sm w-full space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-lg">MÃ QR ĐIỂM DANH BUỔI HỌC</h3>
            <div className="p-3 bg-white border border-slate-200 rounded-2xl inline-block">
              <QRCodeSVG value={activeSession.qr_payload} size={260} level="H" />
            </div>
            <div className="text-4xl font-extrabold font-mono tracking-widest text-[#a15809]">
              {activeSession.pin}
            </div>
            <p className="text-xs text-slate-500">Mã tự làm mới sau 30 giây để chống gian lận.</p>
            <button
              type="button"
              onClick={() => setIsQrModalOpen(false)}
              className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#0f2236] text-white hover:bg-slate-800"
            >
              Đóng cửa sổ
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
