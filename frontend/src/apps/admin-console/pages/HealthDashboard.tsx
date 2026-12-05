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

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Eye,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";
import { FrostedPageHeader } from "../../../components/layouts";
import {
  Badge,
  Button,
  GlassSurfaceCard,
  SlideOverDrawer,
} from "../../../components/ui";
import { WorkflowService } from "../../../services/workflowService";
import {
  AuditLogItem,
  CoreInfrastructureHealth,
  PaginatedAuditLogsResponse,
} from "../../../types/workflow";

export const HealthDashboard: React.FC = () => {
  const [healthList, setHealthList] = useState<CoreInfrastructureHealth[]>([]);
  const [auditLogsData, setAuditLogsData] = useState<PaginatedAuditLogsResponse>({
    items: [],
    total: 0,
    page: 1,
    page_size: 20,
    total_pages: 1,
  });

  const [moduleFilter, setModuleFilter] = useState("");
  const [actionQuery, setActionQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const statusOf = (probe: CoreInfrastructureHealth) =>
    clockTick - new Date(probe.last_heartbeat).getTime() > probe.stale_after_seconds * 1000
      ? "STALE"
      : probe.status;

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setPartialError(null);
    const [probesRes, logsRes] = await Promise.allSettled([
      WorkflowService.getInfrastructureHealth(),
      WorkflowService.getAuditLogs({
        module: moduleFilter || undefined,
        action: actionQuery || undefined,
        severity: severityFilter || undefined,
        page: currentPage,
        pageSize: 20,
      }),
    ]);

    if (probesRes.status === "fulfilled") setHealthList(probesRes.value);
    if (logsRes.status === "fulfilled") setAuditLogsData(logsRes.value);

    if (probesRes.status === "rejected" || logsRes.status === "rejected") {
      setPartialError("Một số nguồn kiểm tra sức khỏe hoặc nhật ký tạm thời không phản hồi.");
    }
    setIsLoading(false);
  }, [moduleFilter, actionQuery, severityFilter, currentPage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Sức khỏe Hạ tầng & Nhật ký Kiểm toán"
        description="Đo độ trễ và trạng thái các dịch vụ lõi theo thời gian thực cùng nhật ký thao tác quản trị bất biến."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadData()}
            loading={isLoading}
            leftIcon={<RefreshCw className="w-4 h-4 text-[#0284C7]" />}
          >
            Kiểm tra sức khỏe
          </Button>
        }
      />

      {partialError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-[14px] border border-[#FECDD3] bg-[#FFF1F2]/92 px-4 py-3 text-sm text-[#9F1239]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-[#C83246]" />
          <span>{partialError}</span>
        </div>
      )}

      {/* 30/70 Asymmetric Grid: 4 cols Probes / 8 cols Immutable Audit Trail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left (30%): Service Probes */}
        <div className="xl:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Thăm dò dịch vụ lõi ({healthList.length})
            </h2>
            <span className="text-xs font-mono text-[#475569] tabular-nums">
              {healthList.filter((p) => statusOf(p) === "HEALTHY").length} khỏe ·{" "}
              {healthList.filter((p) => statusOf(p) === "DEGRADED" || statusOf(p) === "STALE").length} chậm ·{" "}
              {healthList.filter((p) => statusOf(p) === "UNHEALTHY").length} lỗi
            </span>
          </div>

          <div className="space-y-3">
            {healthList.map((probe) => {
              const status = statusOf(probe);
              const badgeVariant =
                status === "HEALTHY"
                  ? "success"
                  : status === "DEGRADED" || status === "STALE"
                  ? "warning"
                  : status === "UNKNOWN"
                  ? "neutral"
                  : "danger";
              const statusText =
                status === "HEALTHY"
                  ? "Khỏe mạnh"
                  : status === "DEGRADED"
                  ? "Chậm"
                  : status === "STALE"
                  ? "Cũ"
                  : status === "UNKNOWN"
                  ? "Chưa rõ"
                  : "Lỗi";

              return (
                <GlassSurfaceCard
                  key={probe.component_id}
                  variant="glass"
                  padding="md"
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Server className="w-4 h-4 text-[#0284C7] shrink-0" />
                      <span className="font-bold text-sm text-[#0F172A] truncate">
                        {probe.name}
                      </span>
                    </div>
                    <Badge variant={badgeVariant}>{statusText}</Badge>
                  </div>

                  <p className="text-xs font-mono text-[#64748B] truncate">{probe.endpoint}</p>

                  <div className="flex items-center justify-between text-[11px] font-mono text-[#475569] pt-2 border-t border-[rgba(15,23,42,0.06)] tabular-nums">
                    <span>
                      {probe.latency_ms} ms / ngưỡng {probe.threshold_ms} ms
                    </span>
                    <span>
                      {probe.last_success_at
                        ? new Date(probe.last_success_at).toLocaleTimeString("vi-VN")
                        : "Chưa phản hồi"}
                    </span>
                  </div>
                </GlassSurfaceCard>
              );
            })}
          </div>
        </div>

        {/* Right (70%): Immutable Audit Trail */}
        <GlassSurfaceCard variant="solid" padding="none" className="xl:col-span-8 overflow-hidden">
          <div className="p-4 border-b border-[rgba(15,23,42,0.08)] bg-white/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0284C7]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  Nhật ký Kiểm toán Bất biến (BR-SYS-11)
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Nhấn vào từng dòng để xem chi tiết JSON payload.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-44">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={actionQuery}
                  onChange={(e) => {
                    setActionQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Tìm hành động…"
                  className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs bg-white border border-[rgba(15,23,42,0.12)] rounded-[10px] focus:outline-none focus:border-[#0284C7]"
                />
              </div>

              <select
                value={moduleFilter}
                onChange={(e) => {
                  setModuleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Lọc theo phân hệ"
                className="min-h-[36px] px-2.5 py-1.5 text-xs bg-white border border-[rgba(15,23,42,0.12)] rounded-[10px] text-[#0F172A]"
              >
                <option value="">Tất cả phân hệ</option>
                <option value="identity">Định danh</option>
                <option value="gateway">Cổng API</option>
                <option value="storage">Lưu trữ</option>
                <option value="workflow">Hàng đợi</option>
              </select>

              <select
                value={severityFilter}
                onChange={(e) => {
                  setSeverityFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Lọc theo mức độ"
                className="min-h-[36px] px-2.5 py-1.5 text-xs bg-white border border-[rgba(15,23,42,0.12)] rounded-[10px] text-[#0F172A]"
              >
                <option value="">Tất cả mức độ</option>
                <option value="INFO">Thông tin (INFO)</option>
                <option value="WARNING">Cảnh báo (WARNING)</option>
                <option value="CRITICAL">Nghiêm trọng (CRITICAL)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#475569] font-semibold border-b border-[rgba(15,23,42,0.08)]">
                <tr>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Tác nhân</th>
                  <th className="px-4 py-3">Hành động</th>
                  <th className="px-4 py-3">Phân hệ</th>
                  <th className="px-4 py-3">Mức độ</th>
                  <th className="px-4 py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(15,23,42,0.06)]">
                {auditLogsData.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                      Không có bản ghi nhật ký phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  auditLogsData.items.map((log) => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-[#F0F9FF]/60 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString("vi-VN")}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">
                        {log.actor_email || "Hệ thống"}
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-[#0F172A]">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#64748B] uppercase">
                        {log.module}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            log.severity === "CRITICAL"
                              ? "danger"
                              : log.severity === "WARNING"
                              ? "warning"
                              : "neutral"
                          }
                        >
                          {log.severity}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          leftIcon={<Eye className="w-3.5 h-3.5 text-[#0284C7]" />}
                        >
                          JSON...
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[rgba(15,23,42,0.08)] flex items-center justify-between text-xs text-[#475569] tabular-nums">
            <span>
              Tổng {auditLogsData.total} bản ghi (Trang {auditLogsData.page} /{" "}
              {auditLogsData.total_pages})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1 || isLoading}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= auditLogsData.total_pages || isLoading}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Trang sau
              </Button>
            </div>
          </div>
        </GlassSurfaceCard>
      </div>

      <SlideOverDrawer
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Chi tiết Nhật ký Kiểm toán"
        subtitle={
          selectedLog
            ? `${selectedLog.action} · ${new Date(selectedLog.created_at).toLocaleString("vi-VN")}`
            : undefined
        }
        width="md"
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <dl className="grid grid-cols-2 gap-3 rounded-[14px] bg-[#F8FAFC] border border-[rgba(15,23,42,0.08)] p-4">
              <div>
                <dt className="text-[#64748B]">Tác nhân</dt>
                <dd className="font-semibold text-[#0F172A] mt-0.5">
                  {selectedLog.actor_email || "Hệ thống"}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Địa chỉ IP nguồn</dt>
                <dd className="font-mono font-semibold text-[#0F172A] mt-0.5 tabular-nums">
                  {selectedLog.ip_address || "127.0.0.1"}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Phân hệ</dt>
                <dd className="font-mono uppercase text-[#0F172A] mt-0.5">
                  {selectedLog.module}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">Mức độ</dt>
                <dd className="mt-0.5">
                  <Badge
                    variant={
                      selectedLog.severity === "CRITICAL"
                        ? "danger"
                        : selectedLog.severity === "WARNING"
                        ? "warning"
                        : "neutral"
                    }
                  >
                    {selectedLog.severity}
                  </Badge>
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <span className="font-bold text-[#0F172A]">Payload JSON chi tiết</span>
              <pre className="rounded-[14px] border border-[rgba(15,23,42,0.1)] bg-[#0F172A] text-[#E2E8F0] p-4 font-mono text-[11px] overflow-x-auto leading-relaxed">
                {JSON.stringify(selectedLog.details, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
};
