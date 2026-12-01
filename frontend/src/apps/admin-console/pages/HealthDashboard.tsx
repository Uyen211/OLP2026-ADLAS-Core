// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, Search, Server, ShieldCheck } from "lucide-react";
import { Badge, Button, Card } from "../../../components/ui";
import { WorkflowService } from "../../../services/workflowService";
import {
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

  // Filter States
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionQuery, setActionQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [isLoading, setIsLoading] = useState(false);
  const [clockTick, setClockTick] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  const statusOf = (probe: CoreInfrastructureHealth) =>
    clockTick - new Date(probe.last_heartbeat).getTime() >
    probe.stale_after_seconds * 1000
      ? "STALE"
      : probe.status;

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [probes, logs] = await Promise.all([
        WorkflowService.getInfrastructureHealth(),
        WorkflowService.getAuditLogs({
          module: moduleFilter || undefined,
          action: actionQuery || undefined,
          severity: severityFilter || undefined,
          page: currentPage,
          pageSize: 20,
        }),
      ]);

      setHealthList(probes);
      setAuditLogsData(logs);
    } catch {
      // handled
    } finally {
      setIsLoading(false);
    }
  }, [moduleFilter, actionQuery, severityFilter, currentPage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-6 h-6 text-sky-link shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-ink tracking-tight">
              Infrastructure Health &amp; Immutable Audit Trail
            </h1>
          </div>
          <p className="text-sm text-ink-secondary mt-1">
            Đo latency/status từ các dependency đang cấu hình; lần probe và lần thành công
            gần nhất lấy từ máy chủ.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          }
          onClick={() => loadData()}
        >
          Probe Health
        </Button>
      </div>

      {/* Runtime dependency health grid */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Runtime dependency probes
          </h2>
          <span className="text-xs font-mono tabular-nums text-ink-secondary font-medium">
            {healthList.filter((probe) => statusOf(probe) === "HEALTHY").length} khỏe ·{" "}
            {healthList.filter((probe) => statusOf(probe) === "DEGRADED").length} chậm ·{" "}
            {healthList.filter((probe) => statusOf(probe) === "UNHEALTHY").length} lỗi ·{" "}
            {healthList.filter((probe) => statusOf(probe) === "UNKNOWN").length} chưa cấu
            hình ·{" "}
            {healthList.filter((probe) => statusOf(probe) === "STALE").length} cũ
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {healthList.map((probe) => {
            const status = statusOf(probe);
            return (
              <Card
                key={probe.component_id}
                padding="md"
                className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Server
                        className="w-4 h-4 text-sky-link shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-display font-bold text-sm text-ink truncate">
                        {probe.name}
                      </span>
                    </div>
                    <span
                      className={`inline-flex h-2.5 w-2.5 rounded-full shrink-0 ${
                        status === "HEALTHY"
                          ? "bg-semantic-success"
                          : status === "DEGRADED" || status === "STALE"
                          ? "bg-semantic-warning"
                          : status === "UNKNOWN"
                          ? "bg-ink-muted"
                          : "bg-semantic-danger"
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <p
                    className="text-xs font-mono text-ink-muted mt-1 truncate"
                    translate="no"
                  >
                    {probe.endpoint}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <Badge
                      variant={
                        status === "HEALTHY"
                          ? "success"
                          : status === "DEGRADED" || status === "STALE"
                          ? "warning"
                          : status === "UNKNOWN"
                          ? "neutral"
                          : "danger"
                      }
                    >
                      {status}
                    </Badge>
                    <span className="font-mono tabular-nums text-ink-secondary">
                      {probe.latency_ms} ms / ngưỡng {probe.threshold_ms} ms
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted font-mono tabular-nums">
                  <span>
                    Kiểm tra: {new Date(probe.last_heartbeat).toLocaleString()}
                  </span>
                  <span>
                    {probe.last_success_at
                      ? `Thành công: ${new Date(
                          probe.last_success_at
                        ).toLocaleTimeString()}`
                      : "Chưa từng thành công"}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Immutable Audit Trail Table */}
      <Card
        padding="none"
        className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs overflow-hidden"
      >
        <div className="p-4 border-b border-[var(--border-subtle)] bg-sky-whisper flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="w-5 h-5 text-sky-link shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2 className="font-display text-sm font-bold text-ink">
                Immutable Audit Trail (Rule BR-SYS-11)
              </h2>
              <p className="text-xs text-ink-secondary">
                Append-only administrative operations log.
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <div className="relative w-full md:w-48">
              <Search
                className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-2.5"
                aria-hidden="true"
              />
              <input
                type="text"
                value={actionQuery}
                onChange={(e) => {
                  setActionQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search action…"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-canvas border border-[var(--border-default)] rounded-[var(--radius-md)] text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              />
            </div>

            <select
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 text-xs bg-canvas border border-[var(--border-default)] rounded-[var(--radius-md)] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            >
              <option value="">Tất Cả Phân Hệ</option>
              <option value="identity">Identity</option>
              <option value="gateway">Gateway</option>
              <option value="storage">Storage</option>
              <option value="workflow">Workflow</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 text-xs bg-canvas border border-[var(--border-default)] rounded-[var(--radius-md)] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            >
              <option value="">Tất Cả Mức Độ</option>
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-sky-whisper text-ink-secondary text-xs uppercase tracking-wider font-semibold border-b border-[var(--border-default)]">
              <tr>
                <th className="px-6 py-3.5">Thời Gian Ghi Nhận</th>
                <th className="px-6 py-3.5">Actor</th>
                <th className="px-6 py-3.5">Action</th>
                <th className="px-6 py-3.5">Phân Hệ</th>
                <th className="px-6 py-3.5">Mức Độ</th>
                <th className="px-6 py-3.5">Source IP</th>
                <th className="px-6 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-canvas">
              {auditLogsData.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-8 text-center text-ink-secondary text-xs"
                  >
                    No audit records found matching current filter parameters.
                  </td>
                </tr>
              ) : (
                auditLogsData.items.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-sky-whisper transition-colors text-xs"
                  >
                    <td className="px-6 py-3.5 font-mono tabular-nums text-ink-secondary">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-ink">
                      {log.actor_email || "System"}
                    </td>
                    <td
                      className="px-6 py-3.5 font-mono font-semibold text-ink"
                      translate="no"
                    >
                      {log.action}
                    </td>
                    <td
                      className="px-6 py-3.5 font-mono text-ink-secondary uppercase"
                      translate="no"
                    >
                      {log.module}
                    </td>
                    <td className="px-6 py-3.5">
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
                    <td
                      className="px-6 py-3.5 font-mono tabular-nums text-ink-secondary"
                      translate="no"
                    >
                      {log.ip_address || "127.0.0.1"}
                    </td>
                    <td
                      className="px-6 py-3.5 text-right font-mono text-xs text-ink-secondary max-w-xs truncate"
                      translate="no"
                    >
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-3 bg-sky-whisper border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-ink-secondary">
          <span className="font-mono tabular-nums">
            Total {auditLogsData.total} audit entries (Page {auditLogsData.page} of{" "}
            {auditLogsData.total_pages})
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage <= 1 || isLoading}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage >= auditLogsData.total_pages || isLoading}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
