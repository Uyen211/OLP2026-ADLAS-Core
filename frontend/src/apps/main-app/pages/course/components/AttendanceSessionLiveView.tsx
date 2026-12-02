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

import React from "react";
import { QRCodeSVG } from "qrcode.react";
import { Ban, Clock, Download, FileSpreadsheet, Lock, Maximize2, QrCode } from "lucide-react";
import type {
  AttendanceCredential,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
} from "../../../../../services/attendanceService";

interface AttendanceSessionLiveViewProps {
  inspectingSession: AttendanceSession;
  activeSession: AttendanceCredential | null;
  records: AttendanceRecord[];
  remainingTime: number;
  qrRotationsLeft: number;
  onBack: () => void;
  onOpenQrModal: () => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onCloseSession: (sessionId: string) => void;
  onVoidSession: (sessionId: string) => void;
  onUpdateStatus: (record: AttendanceRecord, status: AttendanceStatus) => void;
}

export const AttendanceSessionLiveView: React.FC<AttendanceSessionLiveViewProps> = ({
  inspectingSession,
  activeSession,
  records,
  remainingTime,
  qrRotationsLeft,
  onBack,
  onOpenQrModal,
  onExportExcel,
  onExportCsv,
  onCloseSession,
  onVoidSession,
  onUpdateStatus,
}) => {
  const isOpen = inspectingSession.status === "ACTIVE" || inspectingSession.status === "OPEN";
  const presentCount = inspectingSession.present_count ?? 0;
  const studentCount = inspectingSession.student_count ?? records.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#539189]/15 pb-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-semibold text-[#a15809] hover:underline mb-1 inline-block"
          >
            &larr; Quay lại danh sách phiên điểm danh
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0f2236]">
            {inspectingSession.title} ({new Date(inspectingSession.starts_at).toLocaleDateString("vi-VN")})
          </h1>
          <p className="text-xs text-slate-500">
            {activeSession?.generation ? (
              <span>Phiên trực tiếp · Mã số {activeSession.generation}</span>
            ) : (
              <span>Chi tiết phiên điểm danh</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOpen && (
            <button
              type="button"
              onClick={() => onCloseSession(inspectingSession.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 shadow-sm transition-all"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Đóng phiên</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onVoidSession(inspectingSession.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 shadow-sm transition-all"
          >
            <Ban className="h-3.5 w-3.5" />
            <span>Hủy phiên</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#539189] text-white hover:bg-[#539189]/90 shadow-sm transition-all"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel (.xls)</span>
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-all"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV (.csv)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-[#539189]/20 bg-[#0f2236] text-white p-6 shadow-sm flex flex-col justify-center items-center text-center">
          <span className="text-xs uppercase font-semibold text-slate-300 tracking-wider">
            MÃ PIN ĐIỂM DANH
          </span>
          <div className="text-5xl font-extrabold tracking-widest my-3 font-mono text-[#dda547]">
            {activeSession?.pin || "—"}
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-300">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Còn lại: {Math.floor(remainingTime / 60)}:{(remainingTime % 60).toString().padStart(2, "0")}
            </span>
          </div>
        </div>

        <div className="md:col-span-2 rounded-2xl border border-[#539189]/20 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm text-[#0f2236]">Thống kê điểm danh</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Lớp có tổng số <strong>{studentCount}</strong> sinh viên. Các chỉ số được tự động cập nhật.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center pt-4">
            <div>
              <div className="text-3xl font-extrabold text-emerald-600">{presentCount}</div>
              <div className="text-xs text-slate-500 font-medium mt-1">Đã điểm danh</div>
            </div>
            <div>
              <div className="text-3xl font-extrabold text-rose-500">{Math.max(0, studentCount - presentCount)}</div>
              <div className="text-xs text-slate-500 font-medium mt-1">Vắng mặt</div>
            </div>
            <div>
              <div className="text-3xl font-extrabold text-[#0f2236]">
                {studentCount > 0 ? Math.round((presentCount / studentCount) * 100) : 0}%
              </div>
              <div className="text-xs text-slate-500 font-medium mt-1">Tỉ lệ tham gia</div>
            </div>
          </div>
        </div>
      </div>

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
              <li>Chiếu mã này lên màn hình lớp (bấm vào nút phóng to).</li>
              <li>Sinh viên mở camera điện thoại, quét mã và bấm vào đường dẫn hiện ra.</li>
              <li>Sinh viên đã đăng nhập sẽ được điểm danh ngay.</li>
            </ol>
            <p className="text-xs font-semibold text-[#a15809]">
              Mã đổi sau <strong>{qrRotationsLeft}</strong> giây.
            </p>
            <button
              type="button"
              onClick={onOpenQrModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0f2236] text-white hover:bg-slate-800 transition-all mt-2"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Phóng to để chiếu</span>
            </button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-4">
        <div className="border-b border-[#539189]/15 pb-3">
          <h3 className="font-bold text-sm text-[#0f2236]">
            Danh sách sinh viên trong lớp ({records.length} sinh viên)
          </h3>
          <p className="text-xs text-slate-500">
            Giảng viên có thể tùy ý thay đổi trạng thái điểm danh của sinh viên bất cứ lúc nào.
          </p>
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
                        onChange={(e) => onUpdateStatus(r, e.target.value as AttendanceStatus)}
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
  );
};
