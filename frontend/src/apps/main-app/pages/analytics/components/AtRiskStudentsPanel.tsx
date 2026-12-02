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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import type { AtRiskListResponse, AtRiskStudent } from "../../../../../services/heatmapService";

interface AtRiskStudentsPanelProps {
  atRisk: AtRiskListResponse | null;
  recipient: AtRiskStudent | null;
  message: string;
  sending: boolean;
  notice: string;
  onSelectRecipient: (student: AtRiskStudent | null) => void;
  onMessageChange: (msg: string) => void;
  onClearNotice: () => void;
  onSendReminder: (event: React.FormEvent) => void;
}

export function AtRiskStudentsPanel({
  atRisk,
  recipient,
  message,
  sending,
  notice,
  onSelectRecipient,
  onMessageChange,
  onClearNotice,
  onSendReminder,
}: AtRiskStudentsPanelProps) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p role="status" className="text-sm text-emerald-700">
        {notice}
      </p>
      {recipient && (
        <form onSubmit={onSendReminder} className="mb-4 space-y-2">
          <label htmlFor="private-reminder" className="block font-semibold">
            Nhắc nhở riêng cho {recipient.full_name}
          </label>
          <textarea
            id="private-reminder"
            value={message}
            maxLength={1000}
            required
            onChange={(event) => onMessageChange(event.target.value)}
            className="block w-full rounded border p-2"
          />
          <button type="submit" disabled={sending || !message.trim()} className="mr-4 underline">
            {sending ? "Đang gửi…" : "Gửi nhắc nhở"}
          </button>
          <button type="button" disabled={sending} onClick={() => onSelectRecipient(null)}>
            Hủy
          </button>
        </form>
      )}
      {!atRisk || atRisk.students.length === 0 ? (
        <p className="p-4 text-center text-sm text-slate-500">
          Hiện chưa ghi nhận sinh viên nào nằm trong nhóm nguy cơ học vụ.
        </p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <th className="p-2">MSSV</th>
              <th className="p-2">Họ tên</th>
              <th className="p-2">Tiến độ học liệu</th>
              <th className="p-2">Chuyên cần</th>
              <th className="p-2">Bài tập gần nhất</th>
              <th className="p-2">LO gặp khó khăn</th>
              <th className="p-2">Lý do cảnh báo</th>
              <th className="p-2">Hỗ trợ</th>
            </tr>
          </thead>
          <tbody>
            {atRisk.students.map((s) => (
              <tr key={s.student_id} className="border-b border-slate-100">
                <td className="p-2 font-mono text-xs">{s.student_code ?? "—"}</td>
                <td className="p-2 font-semibold text-slate-800">{s.full_name}</td>
                <td className="p-2">{s.progress_percent === null ? "—" : `${s.progress_percent}%`}</td>
                <td className="p-2">{s.attendance_score ?? "—"}</td>
                <td className="p-2">{s.latest_assignment_score ?? "—"}</td>
                <td className="p-2 text-xs">
                  {s.weak_lo_codes.length > 0 ? s.weak_lo_codes.join(", ") : "-"}
                </td>
                <td className="p-2 text-xs text-rose-700">{s.risk_reasons.join("; ")}</td>
                <td className="p-2">
                  <button
                    type="button"
                    className="text-sky-800 underline"
                    disabled={sending}
                    onClick={() => {
                      onSelectRecipient(s);
                      onMessageChange("");
                      onClearNotice();
                    }}
                  >
                    Soạn nhắc nhở riêng
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
