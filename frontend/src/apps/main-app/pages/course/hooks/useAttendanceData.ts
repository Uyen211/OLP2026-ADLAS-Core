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

import { useCallback, useEffect, useState } from "react";
import {
  attendanceService,
  type AttendanceCredential,
  type AttendancePolicy,
  type AttendanceRecord,
  type AttendanceSession,
  type AttendanceStatus,
} from "../../../../../services/attendanceService";
import { useAuthStore } from "../../../../../stores/authStore";

export function useAttendanceData(courseId: string) {
  const me = useAuthStore((s) => s.me);
  const role = me?.course_roles?.find((item) => item.course_id === courseId)?.role;
  const instructor =
    role === "INSTRUCTOR" ||
    role === "TA" ||
    me?.system_role === "ADMIN" ||
    (me?.system_role === "TEACHER" && role !== "STUDENT");

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [activeSession, setActiveSession] = useState<AttendanceCredential | null>(null);
  const [activeTab, setActiveTab] = useState<"today" | "history" | "leave_requests" | "policy">("today");
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [policy, setPolicy] = useState<AttendancePolicy | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [creationMode, setCreationMode] = useState<"LIVE" | "PAST">("LIVE");
  const [sessionTitle, setSessionTitle] = useState("Điểm danh buổi 1");
  const [validMinutes, setValidMinutes] = useState(5);
  const [pastDate, setPastDate] = useState("");
  const [isSubmittingSession, setIsSubmittingSession] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [inspectingSessionId, setInspectingSessionId] = useState<string | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [remainingTime, setRemainingTime] = useState(0);
  const [qrRotationsLeft, setQrRotationsLeft] = useState(30);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  const [studentPin, setStudentPin] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveSessionId, setLeaveSessionId] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadSessions = useCallback(async () => {
    try {
      const list = await attendanceService.list(courseId);
      setSessions(list);
      if (list.length > 0 && /^Điểm danh buổi \d+$/.test(sessionTitle)) {
        setSessionTitle(`Điểm danh buổi ${list.length + 1}`);
      }
    } catch (e: any) {
      setError(e?.message || "Không tải được lịch sử điểm danh.");
    }
  }, [courseId, sessionTitle]);

  const loadLeaveRequests = useCallback(async () => {
    try {
      setLeaveRequests(await attendanceService.listCourseLeaveRequests(courseId));
    } catch {
      // Non-blocking
    }
  }, [courseId]);

  const loadPolicy = useCallback(async () => {
    try {
      setPolicy(await attendanceService.getPolicy(courseId));
    } catch {
      // Non-blocking
    }
  }, [courseId]);

  const loadSessionRecords = useCallback(async (sessionId: string) => {
    try {
      setRecords(await attendanceService.records(sessionId));
    } catch (e: any) {
      setError(e?.message || "Không tải được danh sách sinh viên.");
    }
  }, []);

  useEffect(() => {
    void loadSessions();
    void loadLeaveRequests();
    void loadPolicy();
  }, [loadSessions, loadLeaveRequests, loadPolicy]);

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
      setRemainingTime(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
      if (seconds === 0) {
        attendanceService.credential(activeSession.session_id).then(setActiveSession).catch(() => undefined);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession, loadSessions]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingSession(true);
    setError("");
    try {
      const payload: any = { title: sessionTitle.trim(), valid_minutes: validMinutes, rotation_seconds: 30 };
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
      if (cred.session_id) await loadSessionRecords(cred.session_id);
    } catch (e: any) {
      setError(e?.message || "Không thể tạo phiên điểm danh.");
    } finally {
      setIsSubmittingSession(false);
    }
  };

  const handleCloseSession = async (sessionId: string) => {
    try {
      await attendanceService.close(sessionId);
      setActiveSession(null);
      setNotice("Đã đóng phiên điểm danh.");
      await loadSessions();
      await loadSessionRecords(sessionId);
    } catch (e: any) {
      setError(e?.message || "Không thể đóng phiên điểm danh.");
    }
  };

  const handleVoidSession = async (sessionId: string) => {
    try {
      await attendanceService.void(sessionId);
      setActiveSession(null);
      setInspectingSessionId(null);
      setNotice("Đã hủy phiên điểm danh.");
      await loadSessions();
    } catch (e: any) {
      setError(e?.message || "Không thể hủy phiên điểm danh.");
    }
  };

  const handleSavePolicy = async (next: Omit<AttendancePolicy, "version">) => {
    setSavingPolicy(true);
    setError("");
    try {
      const saved = await attendanceService.savePolicy(courseId, next);
      setPolicy(saved);
      setNotice("Đã lưu chính sách chuyên cần.");
    } catch (e: any) {
      setError(e?.message || "Không thể lưu chính sách chuyên cần.");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleUpdateStudentStatus = async (record: AttendanceRecord, newStatus: AttendanceStatus) => {
    if (!inspectingSessionId) return;
    try {
      await attendanceService.update(inspectingSessionId, record.user_id, newStatus, "Giảng viên cập nhật thủ công", record.version);
      await loadSessionRecords(inspectingSessionId);
      await loadSessions();
      setNotice(`Đã đổi trạng thái của ${record.full_name} thành ${newStatus}.`);
    } catch (e: any) {
      setError(e?.message || "Không thể cập nhật trạng thái.");
    }
  };

  const handleReviewLeaveRequest = async (sessionId: string, studentId: string, action: "APPROVE" | "REJECT") => {
    try {
      await attendanceService.reviewLeaveRequest(sessionId, studentId, action);
      await loadLeaveRequests();
      setNotice(action === "APPROVE" ? "Đã duyệt nghỉ phép." : "Đã từ chối nghỉ phép.");
    } catch (e: any) {
      setError(e?.message || "Không thể xử lý đơn nghỉ phép.");
    }
  };

  const downloadExport = async (url: string, filename: string, failMsg: string) => {
    const token = useAuthStore.getState().accessToken;
    const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!response.ok) {
      setError(failMsg);
      return;
    }
    const blob = await response.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(objUrl);
  };

  const handleExportCsv = () =>
    void downloadExport(attendanceService.exportCsvUrl(courseId), `diem-danh-${courseId}.csv`, "Không xuất được file CSV.");
  const handleExportExcel = () =>
    void downloadExport(attendanceService.exportUrl(courseId), `diem-danh-${courseId}.xlsx`, "Không xuất được file Excel.");

  const filteredSessions = sessions.filter((s) => {
    const matchSearch = s.title.toLowerCase().includes(search.toLowerCase());
    if (statusFilter === "OPEN") return matchSearch && (s.status === "ACTIVE" || s.status === "OPEN");
    if (statusFilter === "CLOSED") return matchSearch && s.status === "CLOSED";
    return matchSearch;
  });

  const todaySessions = sessions.filter((s) => new Date(s.starts_at).toDateString() === new Date().toDateString());
  const inspectingSession =
    sessions.find((s) => s.id === inspectingSessionId) ||
    (activeSession && inspectingSessionId === activeSession.session_id
      ? ({
          id: activeSession.session_id,
          title: sessionTitle,
          status: "ACTIVE",
          starts_at: activeSession.valid_from,
          valid_until: activeSession.session_expires_at,
          student_count: records.length,
          present_count: 0,
        } as AttendanceSession)
      : undefined);

  const handleInspectSession = useCallback(async (sessionId: string) => {
    setInspectingSessionId(sessionId);
    void loadSessionRecords(sessionId);
    const target = sessions.find((s) => s.id === sessionId);
    if (target && (target.status === "ACTIVE" || target.status === "OPEN") && (!target.valid_until || Date.parse(target.valid_until) > Date.now())) {
      try {
        const cred = await attendanceService.credential(sessionId);
        setActiveSession(cred);
      } catch {
        setActiveSession(null);
      }
    } else {
      setActiveSession(null);
    }
  }, [loadSessionRecords, sessions]);

  return {
    instructor, sessions, activeSession, setActiveSession, activeTab, setActiveTab,
    leaveRequests, policy, savingPolicy, creationMode, setCreationMode,
    sessionTitle, setSessionTitle, validMinutes, setValidMinutes, pastDate, setPastDate,
    isSubmittingSession, search, setSearch, statusFilter, setStatusFilter,
    inspectingSessionId, setInspectingSessionId, inspectingSession, records,
    remainingTime, qrRotationsLeft, isQrModalOpen, setIsQrModalOpen,
    studentPin, setStudentPin, leaveReason, setLeaveReason, leaveSessionId, setLeaveSessionId,
    submittingLeave, setSubmittingLeave, notice, setNotice, error, setError,
    filteredSessions, todaySessions, loadSessions, loadLeaveRequests, loadSessionRecords,
    handleInspectSession,
    handleCreateSession, handleCloseSession, handleVoidSession, handleSavePolicy,
    handleUpdateStudentStatus, handleReviewLeaveRequest, handleExportCsv, handleExportExcel,
  };
}
