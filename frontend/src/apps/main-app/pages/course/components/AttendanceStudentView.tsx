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

import React, { useState } from "react";
import { AlertTriangle, CalendarCheck, QrCode, Send } from "lucide-react";
import { FrostedPageHeader } from "../../../../../components/layouts";
import {
  Badge,
  Button,
  CometProgressBar,
  GlassSurfaceCard,
  PinCodeInput6,
} from "../../../../../components/ui";
import { attendanceService, type AttendanceSession } from "../../../../../services/attendanceService";
import { showToast } from "../../../components/Toast";
import { QrScannerModal } from "./QrScannerModal";

interface AttendanceStudentViewProps {
  sessions: AttendanceSession[];
  leaveRequests?: any[];
  studentPin: string;
  leaveSessionId: string;
  leaveReason: string;
  submittingLeave: boolean;
  onChangePin: (v: string) => void;
  onChangeLeaveSessionId: (v: string) => void;
  onChangeLeaveReason: (v: string) => void;
  onChangeSubmittingLeave: (v: boolean) => void;
  onReloadSessions: () => Promise<void>;
  onReloadLeaveRequests?: () => Promise<void>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export const AttendanceStudentView: React.FC<AttendanceStudentViewProps> = ({
  sessions,
  leaveRequests = [],
  studentPin,
  leaveSessionId,
  leaveReason,
  submittingLeave,
  onChangePin,
  onChangeLeaveSessionId,
  onChangeLeaveReason,
  onChangeSubmittingLeave,
  onReloadSessions,
  onReloadLeaveRequests,
  onNotice,
  onError,
}) => {
  const [qrOpen, setQrOpen] = useState(false);

  const handleQrScanned = async (rawValue: string) => {
    let targetSessionId = "";
    try {
      const parsed = JSON.parse(rawValue) as { session_id?: string };
      if (parsed?.session_id) targetSessionId = parsed.session_id;
    } catch {
      const openSession = sessions.find(
        (s) =>
          (s.status === "ACTIVE" || s.status === "OPEN") &&
          (!s.valid_until || Date.parse(s.valid_until) > Date.now())
      );
      if (openSession) targetSessionId = openSession.id;
    }
    if (!targetSessionId) {
      onError("Mã QR không hợp lệ hoặc không tìm thấy phiên điểm danh đang mở.");
      return;
    }
    try {
      await attendanceService.checkIn(targetSessionId, "QR", rawValue);
      onNotice("Điểm danh bằng mã QR thành công.");
      await onReloadSessions();
    } catch (e: unknown) {
      onError(e instanceof Error ? e.message : "Mã QR không chính xác hoặc đã hết hiệu lực.");
    }
  };

  const closedSessions = sessions.filter((s) => s.status !== "ACTIVE" && s.status !== "OPEN");
  const unexcusedCount = closedSessions.filter((s) => !s.my_status || s.my_status === "ABSENT_UNEXCUSED").length;
  const absenceRate = closedSessions.length > 0 ? Math.round((unexcusedCount / closedSessions.length) * 100) : 0;
  const attendedCount = sessions.filter((s) => s.my_status === "PRESENT" || s.my_status === "LATE" || s.my_status === "ABSENT_EXCUSED").length;
  const attendancePct = sessions.length > 0 ? Math.round((attendedCount / sessions.length) * 100) : 100;

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Điểm danh buổi học"
        description="Nhập mã PIN 6 số trên màn hình giảng viên hoặc quét mã QR để ghi nhận chuyên cần."
        badge={
          <Badge variant={absenceRate >= 20 ? "danger" : "success"} className="font-numeric tabular-nums">
            Chuyên cần: {attendancePct}%
          </Badge>
        }
      />

      {absenceRate >= 15 && closedSessions.length > 0 && (
        <div
          role="alert"
          className={`rounded-[16px] border px-5 py-3.5 flex items-start gap-3 text-xs sm:text-sm ${
            absenceRate >= 20
              ? "border-[#FECDD3] bg-[#FFF1F2]/92 text-[#9F1239]"
              : "border-[#FDE68A] bg-[#FFFBEB]/92 text-[#78500F]"
          }`}
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">
              {absenceRate >= 20
                ? `Cảnh báo vượt ngưỡng vắng (${absenceRate}% >= 20%)`
                : `Lưu ý chuyên cần (đang vắng ${absenceRate}% / ngưỡng 20%)`}
            </p>
            <p className="text-xs mt-0.5 opacity-90">
              Vắng không phép từ 20% số buổi trở lên có thể bị cấm thi kết thúc học phần theo quy chế.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 6-box PIN + QR Check-in */}
        <GlassSurfaceCard variant="elevated" padding="lg" className="lg:col-span-6 space-y-5 text-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Xác nhận có mặt</h2>
            <p className="text-xs text-[#64748B]">
              Nhập lần lượt 6 chữ số hoặc dán mã PIN từ giảng viên.
            </p>
          </div>

          <div className="flex justify-center py-1">
            <PinCodeInput6
              value={studentPin}
              onChange={onChangePin}
              ariaLabel="Nhập mã PIN điểm danh 6 chữ số"
            />
          </div>

          <div className="space-y-2.5 max-w-sm mx-auto pt-1">
            <Button
              variant="primary"
              className="w-full"
              disabled={studentPin.length !== 6}
              onClick={async () => {
                const openSession = sessions.find(
                  (s) =>
                    (s.status === "ACTIVE" || s.status === "OPEN") &&
                    (!s.valid_until || Date.parse(s.valid_until) > Date.now())
                );
                if (!openSession) {
                  onError("Hiện không có phiên điểm danh nào đang mở.");
                  return;
                }
                try {
                  await attendanceService.checkIn(openSession.id, "PIN", studentPin);
                  onNotice("Điểm danh thành công.");
                  onChangePin("");
                  await onReloadSessions();
                } catch (e: unknown) {
                  onError(e instanceof Error ? e.message : "Mã PIN không chính xác hoặc đã hết hạn.");
                }
              }}
            >
              Xác nhận PIN
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setQrOpen(true)}
              leftIcon={<QrCode className="h-4 w-4 text-[#0284C7]" />}
            >
              Quét mã QR bằng Camera...
            </Button>
          </div>
        </GlassSurfaceCard>

        {/* Right: Leave Request Form */}
        <GlassSurfaceCard variant="glass" padding="lg" className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[rgba(15,23,42,0.08)] pb-3">
            <CalendarCheck className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            <h3 className="font-display font-bold text-base text-[#0F172A]">
              Gửi đơn xin nghỉ phép buổi học
            </h3>
          </div>

          <CometProgressBar
            value={attendancePct}
            label={`Tỉ lệ chuyên cần (${attendedCount}/${sessions.length} buổi)`}
            showPercent
            tone={absenceRate >= 20 ? "danger" : "success"}
          />

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!leaveSessionId || !leaveReason) return;
              onChangeSubmittingLeave(true);
              try {
                await attendanceService.submitLeaveRequest(leaveSessionId, leaveReason);
                showToast("success", "Đã gửi đơn xin nghỉ phép đến giảng viên.");
                onNotice("Đã gửi đơn xin nghỉ phép đến giảng viên.");
                onChangeLeaveReason("");
                onChangeLeaveSessionId("");
                await onReloadLeaveRequests?.();
              } catch (err: unknown) {
                onError(err instanceof Error ? err.message : "Không thể gửi đơn xin nghỉ phép.");
              } finally {
                onChangeSubmittingLeave(false);
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Chọn buổi học *</label>
              <select
                value={leaveSessionId}
                onChange={(e) => onChangeLeaveSessionId(e.target.value)}
                required
                className="w-full min-h-[40px] text-xs rounded-[12px] border border-[rgba(15,23,42,0.14)] bg-white px-3 py-2 text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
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
              <label className="block text-xs font-semibold text-[#475569] mb-1">Lý do nghỉ phép *</label>
              <textarea
                rows={2}
                required
                value={leaveReason}
                onChange={(e) => onChangeLeaveReason(e.target.value)}
                placeholder="Trình bày lý do chính đáng và thông tin minh chứng nếu có…"
                className="w-full text-xs rounded-[12px] border border-[rgba(15,23,42,0.14)] bg-white p-3 text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              loading={submittingLeave}
              leftIcon={<Send className="w-3.5 h-3.5 text-[#0284C7]" />}
            >
              Gửi đơn xin nghỉ
            </Button>
          </form>
        </GlassSurfaceCard>
      </div>

      {/* History Table */}
      <GlassSurfaceCard variant="solid" padding="none" className="overflow-hidden">
        <div className="border-b border-[rgba(15,23,42,0.08)] px-6 py-4 bg-white/60">
          <h3 className="font-display font-bold text-base text-[#0F172A]">
            Lịch sử điểm danh của bạn ({sessions.length} buổi)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[rgba(15,23,42,0.08)] font-semibold text-[#475569]">
                <th className="py-3 px-4">Buổi học</th>
                <th className="py-3 px-4">Ngày điểm danh</th>
                <th className="py-3 px-4 text-right">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(15,23,42,0.06)]">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-[#64748B]">
                    Chưa có phiên điểm danh nào trong môn học này.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => {
                  const lr = leaveRequests.find((item) => item.session_id === s.id);
                  const badgeVariant =
                    s.my_status === "PRESENT"
                      ? "success"
                      : s.my_status === "LATE"
                      ? "warning"
                      : s.my_status === "ABSENT_EXCUSED"
                      ? "primary"
                      : s.status === "ACTIVE" || s.status === "OPEN"
                      ? "neutral"
                      : "danger";
                  const statusLabel =
                    s.my_status === "PRESENT"
                      ? "Có mặt"
                      : s.my_status === "LATE"
                      ? "Đi muộn"
                      : s.my_status === "ABSENT_EXCUSED"
                      ? "Vắng có phép"
                      : s.status === "ACTIVE" || s.status === "OPEN"
                      ? "Chưa điểm danh"
                      : "Vắng không phép";

                  return (
                    <tr key={s.id} className="hover:bg-[#F0F9FF]/45">
                      <td className="py-3 px-4 font-semibold text-[#0F172A]">
                        <div>{s.title}</div>
                        {lr && (
                          <div className="mt-1 text-[11px] font-normal text-[#64748B]">
                            Đơn nghỉ phép:{" "}
                            <span
                              className={
                                lr.status === "APPROVED"
                                  ? "font-semibold text-[#2E7D5B]"
                                  : lr.status === "REJECTED"
                                  ? "font-semibold text-[#C83246]"
                                  : "font-semibold text-[#B47B1E]"
                              }
                            >
                              {lr.status === "APPROVED"
                                ? "Đã duyệt"
                                : lr.status === "REJECTED"
                                ? "Đã từ chối"
                                : "Đang chờ duyệt"}
                            </span>
                            {lr.review_note ? ` (${lr.review_note})` : ""}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#475569] tabular-nums">
                        {new Date(s.starts_at).toLocaleString("vi-VN")}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Badge variant={badgeVariant}>{statusLabel}</Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassSurfaceCard>

      <QrScannerModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onScanned={handleQrScanned}
      />
    </div>
  );
};
