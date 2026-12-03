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
import { QrCode } from "lucide-react";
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
      if (parsed && parsed.session_id) targetSessionId = parsed.session_id;
    } catch {
      const openSession = sessions.find(
        (s) => (s.status === "ACTIVE" || s.status === "OPEN") && (!s.valid_until || Date.parse(s.valid_until) > Date.now())
      );
      if (openSession) targetSessionId = openSession.id;
    }
    if (!targetSessionId) {
      onError("Mã QR không hợp lệ hoặc không tìm thấy phiên điểm danh đang mở.");
      return;
    }
    try {
      await attendanceService.checkIn(targetSessionId, "QR", rawValue);
      onNotice("Điểm danh bằng mã QR thành công!");
      await onReloadSessions();
    } catch (e: any) {
      onError(e?.message || "Mã QR không chính xác hoặc đã hết hiệu lực.");
    }
  };

  return (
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
            onChange={(e) => onChangePin(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Nhập PIN 6 số"
            className="w-full text-center text-3xl font-extrabold font-mono tracking-widest p-3 rounded-xl border border-slate-300 focus:border-[#539189] focus:outline-none"
          />

          <button
            type="button"
            disabled={studentPin.length !== 6}
            onClick={async () => {
              const openSession = sessions.find(
                (s) => (s.status === "ACTIVE" || s.status === "OPEN") && (!s.valid_until || Date.parse(s.valid_until) > Date.now())
              );
              if (!openSession) {
                onError("Hiện không có phiên điểm danh nào đang mở.");
                return;
              }
              try {
                await attendanceService.checkIn(openSession.id, "PIN", studentPin);
                onNotice("Điểm danh thành công!");
                onChangePin("");
                await onReloadSessions();
              } catch (e: any) {
                onError(e?.message || "Mã PIN không chính xác hoặc đã hết hạn.");
              }
            }}
            className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#a15809] text-white hover:bg-[#a15809]/90 disabled:opacity-50"
          >
            Xác nhận PIN
          </button>

          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-xs border border-[#0284C7]/40 bg-[#F0F9FF] text-[#0369A1] hover:bg-[#E0F2FE]"
          >
            <QrCode className="h-4 w-4" />
            <span>Quét mã QR điểm danh</span>
          </button>
        </div>
      </div>

      <QrScannerModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        onScanned={handleQrScanned}
      />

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
                sessions.map((s) => {
                  const lr = leaveRequests.find((item) => item.session_id === s.id);
                  return (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      <div>{s.title}</div>
                      {lr && (
                        <div className="mt-1 text-[11px] font-normal text-slate-500">
                          Đơn nghỉ phép:{" "}
                          <span className={lr.status === "APPROVED" ? "font-semibold text-emerald-700" : lr.status === "REJECTED" ? "font-semibold text-rose-700" : "font-semibold text-amber-700"}>
                            {lr.status === "APPROVED" ? "Đã duyệt" : lr.status === "REJECTED" ? "Đã từ chối" : "Đang chờ duyệt"}
                          </span>
                          {lr.review_note ? ` (${lr.review_note})` : ""}
                        </div>
                      )}
                    </td>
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm space-y-3">
        <h3 className="font-bold text-sm text-[#0f2236]">Gửi đơn xin nghỉ phép buổi học</h3>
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
            } catch (err: any) {
              onError(err?.message || "Không thể gửi đơn xin nghỉ phép.");
            } finally {
              onChangeSubmittingLeave(false);
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Chọn buổi học *</label>
            <select
              value={leaveSessionId}
              onChange={(e) => onChangeLeaveSessionId(e.target.value)}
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
              onChange={(e) => onChangeLeaveReason(e.target.value)}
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
  );
};
