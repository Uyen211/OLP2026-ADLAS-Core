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
import { ShieldAlert } from "lucide-react";
import type { UserSession } from "../../../types/system";
import { Badge } from "../../../components/ui/Badge";

interface ActiveSessionsTableProps {
  sessions: UserSession[];
  isLoading: boolean;
  onSelectRevoke: (session: UserSession) => void;
}

export const ActiveSessionsTable: React.FC<ActiveSessionsTableProps> = ({
  sessions,
  isLoading,
  onSelectRevoke,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      <div className="p-4 border-b border-slate-100 bg-slate-50/50">
        <p className="text-xs text-slate-500">
          Các phiên đăng nhập đang hoạt động. Thu hồi phiên sẽ vô hiệu hóa token ngay lập tức trên toàn hệ thống (BR-SYS-02).
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold border-b border-slate-100">
            <tr>
              <th className="px-6 py-3.5">Phiên / Người dùng</th>
              <th className="px-6 py-3.5">IP Máy khách</th>
              <th className="px-6 py-3.5">Trình duyệt</th>
              <th className="px-6 py-3.5">Thời điểm cấp</th>
              <th className="px-6 py-3.5">Trạng thái</th>
              <th className="px-6 py-3.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                  Đang quét bảng phiên đăng nhập...
                </td>
              </tr>
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                  Hiện không có phiên đăng nhập nào đang hoạt động.
                </td>
              </tr>
            ) : (
              sessions.map((sess) => (
                <tr key={sess.session_id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-900">{sess.full_name}</span>
                      <span className="text-xs text-slate-500">{sess.email}</span>
                      <span className="font-mono text-xs text-slate-400 mt-0.5">
                        {sess.session_id.slice(0, 16)}...
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-700">{sess.ip_address}</td>
                  <td className="px-6 py-4 text-xs text-slate-500 max-w-xs truncate">{sess.user_agent}</td>
                  <td className="px-6 py-4 text-xs text-slate-500 font-mono">
                    {new Date(sess.issued_at).toLocaleString("vi-VN")}
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={sess.status === "ACTIVE" ? "success" : "danger"}>
                      {sess.status === "ACTIVE" ? "Đang hoạt động" : "Đã thu hồi"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {sess.status === "ACTIVE" && (
                      <button
                        type="button"
                        onClick={() => onSelectRevoke(sess)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Thu hồi
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
