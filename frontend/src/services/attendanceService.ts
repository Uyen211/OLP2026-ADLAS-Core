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

import { httpRequest } from "./httpClient";
import type {
  AttendanceSession,
  AttendanceCredential,
  AttendanceRecord,
  AttendancePolicy,
  AttendanceCheckInPayload,
  AttendanceCheckInResponse,
  AttendanceStatus,
} from "../types/attendance";

export * from "../types/attendance";

export const attendanceService = {
  list(courseId: string) {
    return httpRequest<AttendanceSession[]>(`/attendance/courses/${courseId}/sessions`);
  },
  getPolicy(courseId: string) {
    return httpRequest<AttendancePolicy>(`/attendance/courses/${courseId}/policy`);
  },
  savePolicy(courseId: string, body: Omit<AttendancePolicy, "version">) {
    return httpRequest<AttendancePolicy>(`/attendance/courses/${courseId}/policy`, {
      method: "PUT",
      body,
    });
  },
  create(
    courseId: string,
    body: {
      title: string;
      valid_minutes: number;
      rotation_seconds: number;
      starts_at?: string;
    }
  ) {
    return httpRequest<AttendanceCredential & { status: string; title: string }>(
      `/attendance/courses/${courseId}/sessions`,
      { method: "POST", body }
    );
  },
  listCourseLeaveRequests(courseId: string) {
    return httpRequest<any[]>(`/attendance/courses/${courseId}/leave-requests`);
  },
  submitLeaveRequest(sessionId: string, reason: string, fileUrl?: string) {
    return httpRequest(`/attendance/sessions/${sessionId}/leave-requests`, {
      method: "POST",
      body: { reason, evidence_object_key: fileUrl },
    });
  },
  reviewLeaveRequest(
    sessionId: string,
    studentId: string,
    action: "APPROVE" | "REJECT",
    note?: string
  ) {
    const status = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const qs = new URLSearchParams({ status });
    if (note) qs.set("note", note);
    return httpRequest(
      `/attendance/sessions/${sessionId}/leave-requests/${studentId}?${qs.toString()}`,
      { method: "PATCH" }
    );
  },
  credential(sessionId: string) {
    return httpRequest<AttendanceCredential>(`/attendance/sessions/${sessionId}/credential`);
  },
  records(sessionId: string) {
    return httpRequest<AttendanceRecord[]>(`/attendance/sessions/${sessionId}/records`);
  },
  checkIn(sessionId: string, method: "QR" | "PIN", credential: string) {
    const payload: AttendanceCheckInPayload = {
      session_id: sessionId,
      method,
      credential,
    };
    return httpRequest<AttendanceCheckInResponse>(`/attendance/check-in`, {
      method: "POST",
      body: payload,
    });
  },
  update(
    sessionId: string,
    studentId: string,
    status: AttendanceStatus,
    reason: string,
    expectedVersion: number
  ) {
    return httpRequest(`/attendance/sessions/${sessionId}/records/${studentId}`, {
      method: "PATCH",
      body: { status, reason, expected_version: expectedVersion },
    });
  },
  close(sessionId: string) {
    return httpRequest(`/attendance/sessions/${sessionId}/close`, { method: "POST" });
  },
  void(sessionId: string) {
    return httpRequest(`/attendance/sessions/${sessionId}/void`, { method: "POST" });
  },
  exportUrl(courseId: string) {
    return `/api/v1/attendance/courses/${courseId}/export.xlsx`;
  },
  exportCsvUrl(courseId: string) {
    return `/api/v1/attendance/courses/${courseId}/export.csv`;
  },
};
