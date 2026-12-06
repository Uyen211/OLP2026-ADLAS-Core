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
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Ban,
  Check,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Lock,
  Maximize2,
  QrCode,
  X,
} from "lucide-react";
import { FrostedPageHeader } from "../../../../../components/layouts";
import {
  Badge,
  Button,
  CometProgressBar,
  ConfirmDialog,
  GlassSurfaceCard,
} from "../../../../../components/ui";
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

const QUICK_STATUS_BUTTONS: Array<{
  status: AttendanceStatus;
  label: string;
  activeCls: string;
  icon: React.ReactNode;
}> = [
  {
    status: "PRESENT",
    label: "Có mặt",
    activeCls: "bg-[#ECFDF5] text-[#2E7D5B] border-[#A7F3D0]",
    icon: <Check className="w-3.5 h-3.5" />,
  },
  {
    status: "LATE",
    label: "Muộn",
    activeCls: "bg-[#FFFBEB] text-[#B47B1E] border-[#FDE68A]",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  {
    status: "ABSENT_EXCUSED",
    label: "Có phép",
    activeCls: "bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]",
    icon: <FileCheck2 className="w-3.5 h-3.5" />,
  },
  {
    status: "ABSENT_UNEXCUSED",
    label: "Vắng",
    activeCls: "bg-[#FFF1F2] text-[#C83246] border-[#FECDD3]",
    icon: <X className="w-3.5 h-3.5" />,
  },
];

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
  const [confirmVoidOpen, setConfirmVoidOpen] = useState(false);

  const isOpen = inspectingSession.status === "ACTIVE" || inspectingSession.status === "OPEN";
  const presentCount = inspectingSession.present_count ?? 0;
  const studentCount = inspectingSession.student_count ?? records.length;
  const rate = studentCount > 0 ? Math.round((presentCount / studentCount) * 100) : 0;

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title={`${inspectingSession.title} (${new Date(inspectingSession.starts_at).toLocaleDateString("vi-VN")})`}
        description={
          activeSession?.generation
            ? `Phiên trực tiếp · Thế hệ mã số ${activeSession.generation}`
            : "Chi tiết và điều chỉnh trạng thái điểm danh theo thời gian thực."
        }
        meta={
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách phiên điểm danh</span>
          </button>
        }
        badge={
          <Badge variant={isOpen ? "success" : "neutral"}>
            {isOpen ? "Đang mở" : "Đã đóng"}
          </Badge>
        }
        actions={
          <>
            {isOpen && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onCloseSession(inspectingSession.id)}
                leftIcon={<Lock className="h-3.5 w-3.5 text-[#B47B1E]" />}
              >
                Đóng phiên
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmVoidOpen(true)}
              leftIcon={<Ban className="h-3.5 w-3.5" />}
            >
              Hủy phiên...
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onExportExcel}
              leftIcon={<FileSpreadsheet className="h-4 w-4 text-[#0284C7]" />}
            >
              Excel (.xls)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onExportCsv}
              leftIcon={<Download className="h-4 w-4 text-[#2E7D5B]" />}
            >
              CSV
            </Button>
          </>
        }
      />

      {/* 2-Column Live Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassSurfaceCard
          variant="elevated"
          padding="lg"
          className="lg:col-span-5 flex flex-col justify-between gap-4 border border-[#BAE6FD]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0369A1]">
              <QrCode className="h-4 w-4" />
              Mã PIN &amp; QR Điểm danh
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#64748B] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#0284C7]" />
              {Math.floor(remainingTime / 60)}:{(remainingTime % 60).toString().padStart(2, "0")}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            {activeSession && (
              <div className="p-2.5 rounded-[16px] border border-[rgba(2,132,199,0.16)] bg-white shrink-0 shadow-xs">
                <QRCodeSVG value={activeSession.qr_payload} size={136} level="H" />
              </div>
            )}
            <div className="space-y-2.5 text-center sm:text-left flex-1">
              <div className="text-4xl font-bold tracking-[0.2em] font-mono text-[#0F172A] tabular-nums">
                {activeSession?.pin || "------"}
              </div>
              {activeSession && (
                <p className="text-xs font-medium text-[#B47B1E] tabular-nums">
                  Mã QR tự đổi sau <strong>{qrRotationsLeft}</strong> giây
                </p>
              )}
              {activeSession && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onOpenQrModal}
                  leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
                >
                  Phóng to để chiếu...
                </Button>
              )}
            </div>
          </div>
        </GlassSurfaceCard>

        <GlassSurfaceCard
          variant="glass"
          padding="lg"
          className="lg:col-span-7 flex flex-col justify-between gap-4"
        >
          <div>
            <h3 className="font-display font-bold text-base text-[#0F172A]">
              Thống kê điểm danh thời gian thực
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Tổng sĩ số lớp: <strong className="text-[#0F172A]">{studentCount}</strong> sinh viên.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center py-2">
            <div className="rounded-[14px] bg-[#ECFDF5]/80 border border-[#A7F3D0] p-3">
              <div className="font-numeric text-3xl font-bold text-[#2E7D5B] tabular-nums">
                {presentCount}
              </div>
              <div className="text-xs text-[#475569] font-medium mt-1">Đã điểm danh</div>
            </div>
            <div className="rounded-[14px] bg-[#FFF1F2]/80 border border-[#FECDD3] p-3">
              <div className="font-numeric text-3xl font-bold text-[#C83246] tabular-nums">
                {Math.max(0, studentCount - presentCount)}
              </div>
              <div className="text-xs text-[#475569] font-medium mt-1">Vắng mặt</div>
            </div>
            <div className="rounded-[14px] bg-[#E0F2FE]/70 border border-[#BAE6FD] p-3">
              <div className="font-numeric text-3xl font-bold text-[#0369A1] tabular-nums">
                {rate}%
              </div>
              <div className="text-xs text-[#475569] font-medium mt-1">Tỉ lệ tham gia</div>
            </div>
          </div>

          <CometProgressBar value={rate} label="Tỉ lệ có mặt hiện tại" showPercent size="md" />
        </GlassSurfaceCard>
      </div>

      {/* Real-time Student Roster with 4 Quick Status Buttons */}
      <GlassSurfaceCard variant="solid" padding="none" className="overflow-hidden">
        <div className="border-b border-[rgba(15,23,42,0.08)] px-6 py-4 bg-white/60">
          <h3 className="font-display font-bold text-base text-[#0F172A]">
            Danh sách sinh viên ({records.length} sinh viên)
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Chọn nhanh trạng thái điểm danh bằng một chạm cho từng sinh viên.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[rgba(15,23,42,0.08)] font-semibold text-[#475569]">
                <th className="py-3 px-4">Sinh viên</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Phương thức</th>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(15,23,42,0.06)]">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#64748B]">
                    Chưa có dữ liệu sinh viên trong phiên này.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.user_id} className="hover:bg-[#F0F9FF]/45 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{r.full_name}</td>
                    <td className="py-3 px-4 text-[#475569]">{r.email}</td>
                    <td className="py-3 px-4">
                      {r.check_in_method ? (
                        <Badge variant="neutral" className="font-mono text-[10px]">
                          {r.check_in_method}
                        </Badge>
                      ) : (
                        <span className="text-[#94A3B8]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#64748B] tabular-nums">
                      {r.checked_in_at ? new Date(r.checked_in_at).toLocaleTimeString("vi-VN") : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {QUICK_STATUS_BUTTONS.map((btn) => {
                          const isCurrent = r.status === btn.status;
                          return (
                            <button
                              key={btn.status}
                              type="button"
                              aria-pressed={isCurrent}
                              onClick={() => onUpdateStatus(r, btn.status)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] border text-[11px] font-semibold transition-all ${
                                isCurrent
                                  ? `${btn.activeCls} shadow-2xs`
                                  : "bg-white border-[rgba(15,23,42,0.1)] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
                              }`}
                            >
                              {btn.icon}
                              <span>{btn.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </GlassSurfaceCard>

      <ConfirmDialog
        isOpen={confirmVoidOpen}
        onClose={() => setConfirmVoidOpen(false)}
        onConfirm={() => {
          setConfirmVoidOpen(false);
          onVoidSession(inspectingSession.id);
        }}
        title="Hủy phiên điểm danh?"
        description="Phiên điểm danh bị hủy sẽ không được tính vào chuyên cần của sinh viên. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Hủy phiên"
        variant="danger"
      />
    </div>
  );
};
