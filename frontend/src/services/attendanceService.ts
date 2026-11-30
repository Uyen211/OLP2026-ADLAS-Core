import { httpRequest } from "./httpClient";

export interface AttendanceSession { id:string; title:string; status:string; starts_at:string; valid_until:string; present_count:number|null; student_count:number|null; late_count:number|null; excused_count:number|null; unexcused_count:number|null; my_status:string|null }
export interface AttendanceCredential { session_id:string; generation:number; qr_payload:string; pin:string; valid_from:string; valid_until:string; session_expires_at:string }
export interface AttendanceRecord { user_id:string; full_name:string; email:string; status:string; check_in_method:string|null; checked_in_at:string|null; version:number }
export interface AttendancePolicy { count_excused_as_present:boolean; exam_ban_enabled:boolean; absence_threshold_percent:number; version:number }

export const attendanceService = {
  list(courseId:string) { return httpRequest<AttendanceSession[]>(`/attendance/courses/${courseId}/sessions`); },
  getPolicy(courseId:string) { return httpRequest<AttendancePolicy>(`/attendance/courses/${courseId}/policy`); },
  savePolicy(courseId:string,body:Omit<AttendancePolicy,"version">) { return httpRequest<AttendancePolicy>(`/attendance/courses/${courseId}/policy`,{method:"PUT",body:JSON.stringify(body)}); },
  create(courseId:string,body:{title:string;valid_minutes:number;rotation_seconds:number}) { return httpRequest<AttendanceCredential & {status:string;title:string}>(`/attendance/courses/${courseId}/sessions`,{method:"POST",body:JSON.stringify(body)}); },
  credential(sessionId:string) { return httpRequest<AttendanceCredential>(`/attendance/sessions/${sessionId}/credential`); },
  records(sessionId:string) { return httpRequest<AttendanceRecord[]>(`/attendance/sessions/${sessionId}/records`); },
  checkIn(sessionId:string,method:"QR"|"PIN",credential:string) { return httpRequest<{status:string;already_checked_in:boolean}>(`/attendance/check-in`,{method:"POST",body:JSON.stringify({session_id:sessionId,method,credential})}); },
  update(sessionId:string,studentId:string,status:string,reason:string,expectedVersion:number) { return httpRequest(`/attendance/sessions/${sessionId}/records/${studentId}`,{method:"PATCH",body:JSON.stringify({status,reason,expected_version:expectedVersion})}); },
  close(sessionId:string) { return httpRequest(`/attendance/sessions/${sessionId}/close`,{method:"POST"}); },
  exportUrl(courseId:string) { return `/api/v1/attendance/courses/${courseId}/export.xlsx`; },
};
