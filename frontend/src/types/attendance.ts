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

export type AttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT_EXCUSED"
  | "ABSENT_UNEXCUSED";

export interface AttendanceSession {
  id: string;
  course_id?: string;
  title: string;
  status: "ACTIVE" | "OPEN" | "CLOSED" | "VOID" | "SCHEDULED";
  starts_at: string;
  valid_until: string;
  present_count: number | null;
  student_count: number | null;
  late_count: number | null;
  excused_count: number | null;
  unexcused_count: number | null;
  my_status: AttendanceStatus | null;
}

export interface AttendanceCredential {
  session_id: string;
  generation: number;
  qr_payload: string;
  pin: string;
  valid_from: string;
  valid_until: string;
  session_expires_at: string;
}

export interface AttendanceRecord {
  user_id: string;
  full_name: string;
  email: string;
  status: AttendanceStatus;
  check_in_method: "QR" | "PIN" | "MANUAL" | null;
  checked_in_at: string | null;
  version: number;
}

export interface AttendancePolicy {
  count_excused_as_present: boolean;
  exam_ban_enabled: boolean;
  absence_threshold_percent: number;
  version: number;
}

export interface AttendanceCheckInPayload {
  session_id: string;
  method: "QR" | "PIN";
  credential: string;
}

export interface AttendanceCheckInResponse {
  status: AttendanceStatus;
  already_checked_in: boolean;
}
