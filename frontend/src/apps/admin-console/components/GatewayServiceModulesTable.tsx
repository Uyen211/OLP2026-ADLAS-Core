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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import React from "react";
import { Badge } from "../../../components/ui/Badge";
import type { ServiceModuleHealth } from "../../../types/gateway";

interface GatewayServiceModulesTableProps {
  modules: ServiceModuleHealth[];
  getLatencyBadgeColor: (ms: number) => string;
}

export const GatewayServiceModulesTable: React.FC<GatewayServiceModulesTableProps> = ({
  modules,
  getLatencyBadgeColor,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Sức khỏe Phân hệ Dịch vụ & Telemetry</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi heartbeat các phân hệ nghiệp vụ và điều tiết quá tải tự động (BR-GATEWAY-01).
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold border-b border-slate-100">
            <tr>
              <th className="px-6 py-3.5">Phân hệ</th>
              <th className="px-6 py-3.5">Tiền tố đường dẫn</th>
              <th className="px-6 py-3.5">Tình trạng sức khỏe</th>
              <th className="px-6 py-3.5">Tải (Req/phút)</th>
              <th className="px-6 py-3.5">Độ trễ phản hồi</th>
              <th className="px-6 py-3.5">Tỷ lệ lỗi</th>
              <th className="px-6 py-3.5 text-right">Thao tác khẩn cấp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {modules.map((mod) => (
              <tr key={mod.module_id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-6 py-4">
                  <span className="font-semibold text-slate-900">{mod.name}</span>
                  <span className="block font-mono text-xs text-slate-400 mt-0.5">{mod.module_id}</span>
                </td>
                <td className="px-6 py-4 font-mono text-xs text-slate-600">{mod.route_prefix}</td>
                <td className="px-6 py-4">
                  <Badge
                    variant={
                      mod.status === "HEALTHY"
                        ? "success"
                        : mod.status === "HIGH_LOAD"
                        ? "warning"
                        : mod.status === "UNREACHABLE"
                        ? "danger"
                        : "neutral"
                    }
                  >
                    {mod.status === "HEALTHY" ? "Ổn định" : mod.status === "HIGH_LOAD" ? "Tải cao" : mod.status}
                  </Badge>
                </td>
                <td className="px-6 py-4 font-mono text-xs text-slate-700">
                  {mod.req_per_min == null ? "—" : `${mod.req_per_min} req/phút`}
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`text-xs font-mono font-medium px-2 py-0.5 rounded ${getLatencyBadgeColor(
                      mod.latency_ms ?? 999
                    )}`}
                  >
                    {mod.latency_ms == null ? "—" : `${mod.latency_ms} ms`}
                  </span>
                </td>
                <td className="px-6 py-4 font-mono text-xs text-slate-600">
                  {mod.error_rate_pct == null ? "—" : `${mod.error_rate_pct.toFixed(2)}%`}
                </td>
                <td className="px-6 py-4 text-right">
                  <span
                    className="inline-flex items-center px-3 py-1 rounded-pill text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200"
                    title="Các phân hệ nghiệp vụ chạy chung tiến trình Modular Monolith"
                  >
                    Chung tiến trình API
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
