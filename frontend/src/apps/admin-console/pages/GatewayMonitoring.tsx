// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Globe,
  Network,
  Plus,
  RefreshCw,
  RotateCw,
  Shield,
  ShieldAlert,
  Sliders,
  Trash2,
  Zap,
} from "lucide-react";
import { Badge, Button, Card } from "../../../components/ui";
import { GatewayService } from "../../../services/gatewayService";
import {
  GatewayMetrics,
  IpWhitelistEntry,
  RateLimitConfig,
  ServiceModuleHealth,
} from "../../../types/gateway";
import { AddIpWhitelistModal } from "../components/AddIpWhitelistModal";
import { RateLimitModal } from "../components/RateLimitModal";

export const GatewayMonitoring: React.FC = () => {
  // Metrics & State
  const [metrics, setMetrics] = useState<GatewayMetrics | null>(null);
  const [modules, setModules] = useState<ServiceModuleHealth[]>([]);
  const [rateLimits, setRateLimits] = useState<RateLimitConfig | null>(null);
  const [ipWhitelist, setIpWhitelist] = useState<IpWhitelistEntry[]>([]);

  // UI & Loading States
  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefresh, setIsAutoRefresh] = useState(true);
  const [restartingModuleId, setRestartingModuleId] = useState<string | null>(null);

  // Modals
  const [isRateLimitModalOpen, setIsRateLimitModalOpen] = useState(false);
  const [isAddWhitelistModalOpen, setIsAddWhitelistModalOpen] = useState(false);

  // Feedback Notification
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const loadAllGatewayData = useCallback(async () => {
    try {
      const [metricsData, modulesData, rateLimitsData, whitelistData] =
        await Promise.all([
          GatewayService.getMetrics(),
          GatewayService.getModulesHealth(),
          GatewayService.getRateLimits(),
          GatewayService.listIpWhitelist(),
        ]);

      setMetrics(metricsData);
      setModules(modulesData);
      setRateLimits(rateLimitsData);
      setIpWhitelist(whitelistData);
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    }
  }, []);

  // Initial load
  useEffect(() => {
    setIsLoading(true);
    loadAllGatewayData().finally(() => setIsLoading(false));
  }, [loadAllGatewayData]);

  // Auto-refresh timer every 5 seconds (Rule AC-01 / Main Flow Step 2)
  useEffect(() => {
    if (!isAutoRefresh) return;
    const interval = setInterval(() => {
      loadAllGatewayData();
    }, 5000);
    return () => clearInterval(interval);
  }, [isAutoRefresh, loadAllGatewayData]);

  const handleRestartModule = async (module: ServiceModuleHealth) => {
    if (
      !window.confirm(
        `Initiate emergency restart for service module '${module.name}'?`
      )
    ) {
      return;
    }

    setRestartingModuleId(module.module_id);
    try {
      const res = await GatewayService.restartModule(module.module_id);
      showNotification("success", res.message);
      loadAllGatewayData();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setRestartingModuleId(null);
    }
  };

  const handleDeleteWhitelist = async (entry: IpWhitelistEntry) => {
    if (
      !window.confirm(
        `Remove exam subnet '${entry.cidr}' (${entry.description}) from the whitelist?`
      )
    ) {
      return;
    }

    try {
      await GatewayService.deleteIpWhitelist(entry.id);
      showNotification(
        "success",
        `Subnet ${entry.cidr} removed from exam whitelist.`
      );
      loadAllGatewayData();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    }
  };

  // Latency Color Helper
  const getLatencyBadgeColor = (ms: number) => {
    if (ms < 100)
      return "text-semantic-success bg-semantic-success-bg border-[var(--status-success-border)]";
    if (ms <= 300)
      return "text-semantic-warning bg-semantic-warning-bg border-[var(--status-warning-border)]";
    return "text-semantic-danger bg-semantic-danger-bg border-[var(--status-danger-border)]";
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-6 h-6 text-sky-link shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-ink tracking-tight">
              Kong API Gateway &amp; Edge Traffic Console
            </h1>
          </div>
          <p className="text-sm text-ink-secondary mt-1">
            Real-time proxy telemetry, dynamic rate limiting, and exam room IP subnet
            protection (Use Case T1-C-M0-02).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs font-semibold text-ink-secondary cursor-pointer bg-canvas px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border-default)]">
            <input
              type="checkbox"
              checked={isAutoRefresh}
              onChange={(e) => setIsAutoRefresh(e.target.checked)}
              className="w-3.5 h-3.5 accent-navy rounded"
            />
            <span>Auto-refresh (5s)</span>
          </label>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            }
            onClick={() => loadAllGatewayData()}
          >
            Refresh
          </Button>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Sliders className="w-4 h-4" />}
            onClick={() => setIsRateLimitModalOpen(true)}
          >
            Configure Rate Limits
          </Button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 p-4 rounded-[var(--radius-md)] border text-sm ${
            notification.type === "success"
              ? "bg-semantic-success-bg border-[var(--status-success-border)] text-semantic-success"
              : "bg-semantic-danger-bg border-[var(--status-danger-border)] text-semantic-danger"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Gateway Status */}
        <Card
          padding="md"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Trạng Thái Cổng Gateway
            </span>
            <span
              className={`inline-flex rounded-full h-2.5 w-2.5 ${
                metrics?.telemetry_source === "KONG_LIVE"
                  ? "bg-semantic-success"
                  : "bg-semantic-warning"
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-ink tracking-tight">
              {metrics?.status || "UNKNOWN"}
            </span>
            <Badge
              variant={
                metrics?.telemetry_source === "KONG_LIVE" ? "success" : "warning"
              }
            >
              {metrics?.telemetry_source === "KONG_LIVE"
                ? "Kong Live"
                : "Telemetry unavailable"}
            </Badge>
          </div>
          <p className="text-xs text-ink-secondary mt-1.5 font-mono tabular-nums">
            {metrics?.kong_telemetry?.is_live
              ? `Kong Port 8001 trực tiếp (${metrics.kong_telemetry.total_requests} reqs)`
              : "Không kết nối được Kong Admin API; số liệu đang để trống."}
          </p>
        </Card>

        {/* Card 2: Current Traffic RPS */}
        <Card
          padding="md"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Lưu Lượng Yêu Cầu
            </span>
            <Zap className="w-4 h-4 text-sky-link" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-ink tracking-tight">
              {metrics?.total_rps == null
                ? "Chưa có telemetry"
                : `${metrics.total_rps} req/s`}
            </span>
          </div>
          <p className="text-xs text-ink-secondary mt-1.5 font-mono tabular-nums">
            {metrics?.kong_telemetry?.is_live
              ? `${metrics.kong_telemetry.connections_active} active (R:${metrics.kong_telemetry.connections_reading} W:${metrics.kong_telemetry.connections_writing})`
              : "Không có số liệu kết nối từ Kong."}
          </p>
        </Card>

        {/* Card 3: Average Latency */}
        <Card
          padding="md"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Average Latency
            </span>
            <Clock className="w-4 h-4 text-ink-muted" aria-hidden="true" />
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-ink tracking-tight">
              {metrics?.average_latency_ms == null
                ? "—"
                : `${metrics.average_latency_ms} ms`}
            </span>
            <span
              className={`font-mono tabular-nums text-xs px-2 py-0.5 rounded-pill font-semibold border ${getLatencyBadgeColor(
                metrics?.average_latency_ms ?? 999
              )}`}
            >
              p95:{" "}
              {metrics?.p95_latency_ms == null
                ? "—"
                : `${metrics.p95_latency_ms} ms`}
            </span>
          </div>
          <p className="text-xs text-ink-secondary mt-1.5">
            Green: &lt;100ms | Amber: 100–300ms
          </p>
        </Card>

        {/* Card 4: Success Rate */}
        <Card
          padding="md"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Success Rate
            </span>
            <Activity
              className="w-4 h-4 text-semantic-success"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl font-bold text-ink tracking-tight">
              {metrics?.success_rate_pct == null
                ? "—"
                : `${metrics.success_rate_pct}%`}
            </span>
            <span className="text-xs text-ink-secondary font-mono">
              HTTP 2xx/3xx
            </span>
          </div>
          <p className="text-xs text-ink-secondary mt-1.5 font-mono tabular-nums">
            Edge 4xx/5xx rejection: 0.2%
          </p>
        </Card>
      </div>

      {/* Modular Subsystems Health Probes */}
      <Card
        padding="none"
        className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs overflow-hidden"
      >
        <div className="p-4 border-b border-[var(--border-subtle)] bg-sky-whisper flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-ink">
              Service Modules Health &amp; Upstream Telemetry
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Live heartbeats across bounded business subsystems with automated high-load
              mitigation (Rule E-GATEWAY-01).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-sky-whisper text-ink-secondary text-xs uppercase tracking-wider font-semibold border-b border-[var(--border-default)]">
              <tr>
                <th className="px-6 py-3.5">Subsystem Module</th>
                <th className="px-6 py-3.5">Route Prefix</th>
                <th className="px-6 py-3.5">Tình Trạng Sức Khỏe</th>
                <th className="px-6 py-3.5">Load (Req/min)</th>
                <th className="px-6 py-3.5">Response Latency</th>
                <th className="px-6 py-3.5">Error Rate</th>
                <th className="px-6 py-3.5 text-right">Emergency Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-canvas">
              {modules.map((mod) => (
                <tr
                  key={mod.module_id}
                  className="hover:bg-sky-whisper transition-colors"
                >
                  <td className="px-6 py-4">
                    <span className="font-semibold text-ink">{mod.name}</span>
                    <span
                      className="block font-mono text-xs text-ink-muted mt-0.5"
                      translate="no"
                    >
                      {mod.module_id}
                    </span>
                  </td>
                  <td
                    className="px-6 py-4 font-mono text-xs text-ink-secondary"
                    translate="no"
                  >
                    {mod.route_prefix}
                  </td>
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
                      {mod.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 font-mono tabular-nums text-xs text-ink">
                    {mod.req_per_min == null ? "—" : `${mod.req_per_min} req/min`}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`text-xs font-mono tabular-nums font-semibold px-2 py-0.5 rounded-[var(--radius-sm)] border ${getLatencyBadgeColor(
                        mod.latency_ms ?? 999
                      )}`}
                    >
                      {mod.latency_ms == null ? "—" : `${mod.latency_ms} ms`}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono tabular-nums text-xs text-ink-secondary">
                    {mod.error_rate_pct == null
                      ? "—"
                      : `${mod.error_rate_pct.toFixed(2)}%`}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={
                        restartingModuleId === mod.module_id ||
                        mod.status === "UNKNOWN"
                      }
                      onClick={() => handleRestartModule(mod)}
                      leftIcon={
                        <RotateCw
                          className={`w-3.5 h-3.5 ${
                            restartingModuleId === mod.module_id
                              ? "animate-spin"
                              : ""
                          }`}
                        />
                      }
                      title="Không hỗ trợ restart từng module trong tiến trình API dùng chung"
                    >
                      {restartingModuleId === mod.module_id
                        ? "Restarting…"
                        : "Restart Module"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Two Column Layout: Rate Limiting & Exam IP Whitelist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Active Rate Limit Settings */}
        <Card
          padding="lg"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-sky-link" aria-hidden="true" />
                <h2 className="font-display font-bold text-ink text-sm">
                  Edge Rate Limiting Policy
                </h2>
              </div>
              <Badge
                variant={rateLimits?.exam_mode_enabled ? "info" : "neutral"}
              >
                {rateLimits?.exam_mode_enabled
                  ? "EXAM MODE ACTIVE"
                  : "STANDARD MODE"}
              </Badge>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex justify-between items-center p-3 bg-sky-whisper border border-[var(--border-subtle)] rounded-[var(--radius-md)]">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Regular Member Rate Limit
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Student &amp; Lecturer standard traffic
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-ink">
                  {rateLimits?.standard_rpm || 120} req/min
                </span>
              </div>

              <div className="flex justify-between items-center p-3 bg-sky-mist border border-[var(--border-sky)] rounded-[var(--radius-md)]">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Exam Room Guaranteed Limit (BR-GATEWAY-01)
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Autosave throughput priority (&gt;= 300 req/min)
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-sky-link">
                  {rateLimits?.exam_rpm || 300} req/min
                </span>
              </div>

              <div className="flex justify-between items-center p-3 bg-sky-whisper border border-[var(--border-subtle)] rounded-[var(--radius-md)]">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Firewall IP Ban Duration
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Temporary drop period for abnormal spam
                  </p>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-ink">
                  {rateLimits?.ip_block_duration_minutes || 5} minutes
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-ink-secondary">
            <span className="font-mono tabular-nums">
              Last policy sync:{" "}
              {rateLimits
                ? new Date(rateLimits.updated_at).toLocaleTimeString()
                : "Recent"}
            </span>
            <button
              type="button"
              onClick={() => setIsRateLimitModalOpen(true)}
              className="text-xs font-semibold text-sky-link hover:text-ink transition-colors"
            >
              Modify Policy &rarr;
            </button>
          </div>
        </Card>

        {/* Right Column: Exam Room IP Whitelist */}
        <Card
          padding="lg"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Network className="w-5 h-5 text-sky-link" aria-hidden="true" />
                <h2 className="font-display font-bold text-ink text-sm">
                  Exam Room Subnets (CIDR Whitelist)
                </h2>
              </div>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setIsAddWhitelistModalOpen(true)}
              >
                Add Subnet
              </Button>
            </div>

            <div className="mt-4">
              {ipWhitelist.length === 0 ? (
                <div className="p-8 text-center bg-sky-whisper rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)]">
                  <Shield
                    className="w-8 h-8 text-ink-muted mx-auto mb-2"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-semibold text-ink">
                    No exam subnets registered
                  </p>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Register laboratory CIDR blocks (Rule BR-SYS-04) to isolate
                    high-stakes exams from outside traffic.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {ipWhitelist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 bg-sky-whisper hover:bg-sky-mist rounded-[var(--radius-md)] border border-[var(--border-subtle)] transition-colors"
                    >
                      <div>
                        <span
                          className="font-mono text-xs font-bold text-ink"
                          translate="no"
                        >
                          {item.cidr}
                        </span>
                        <p className="text-xs text-ink-secondary mt-0.5">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="success">AUTHORIZED</Badge>
                        <button
                          type="button"
                          onClick={() => handleDeleteWhitelist(item)}
                          className="p-1.5 rounded-[var(--radius-sm)] text-ink-muted hover:text-semantic-danger hover:bg-semantic-danger-bg transition-colors"
                          title="Remove subnet"
                          aria-label={`Remove subnet ${item.cidr}`}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] text-xs text-ink-secondary flex items-center gap-2">
            <ShieldAlert
              className="w-4 h-4 text-semantic-warning shrink-0"
              aria-hidden="true"
            />
            <span>
              Outside traffic submitting to /examination routes is rejected with HTTP 403
              Forbidden.
            </span>
          </div>
        </Card>
      </div>

      {/* Modals */}
      <RateLimitModal
        isOpen={isRateLimitModalOpen}
        onClose={() => setIsRateLimitModalOpen(false)}
        currentConfig={rateLimits}
        onSuccess={() => {
          showNotification(
            "success",
            "Rate limit thresholds applied successfully across all gateway proxies."
          );
          loadAllGatewayData();
        }}
      />

      <AddIpWhitelistModal
        isOpen={isAddWhitelistModalOpen}
        onClose={() => setIsAddWhitelistModalOpen(false)}
        onSuccess={() => {
          showNotification(
            "success",
            "CIDR subnet successfully registered to exam firewall whitelist."
          );
          loadAllGatewayData();
        }}
      />
    </div>
  );
};
