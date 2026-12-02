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

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Globe,
  RefreshCw,
  Sliders,
  Zap,
} from "lucide-react";
import { GatewayService } from "../../../services/gatewayService";
import {
  GatewayMetrics,
  IpWhitelistEntry,
  RateLimitConfig,
  ServiceModuleHealth,
} from "../../../types/gateway";
import { AddIpWhitelistModal } from "../components/AddIpWhitelistModal";
import { GatewayRateLimitPanel } from "../components/GatewayRateLimitPanel";
import { GatewayServiceModulesTable } from "../components/GatewayServiceModulesTable";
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
      const [metricsData, modulesData, rateLimitsData, whitelistData] = await Promise.all([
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

  const handleDeleteWhitelist = async (entry: IpWhitelistEntry) => {
    if (!window.confirm(`Xóa dải IP '${entry.cidr}' (${entry.description}) khỏi danh sách cho phép?`)) {
      return;
    }

    try {
      await GatewayService.deleteIpWhitelist(entry.cidr);
      showNotification("success", `Đã xóa dải IP ${entry.cidr} khỏi danh sách phòng thi.`);
      loadAllGatewayData();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    }
  };

  // Latency Color Helper
  const getLatencyBadgeColor = (ms: number) => {
    if (ms < 100) return "text-emerald-700 bg-emerald-50 border-emerald-200";
    if (ms <= 300) return "text-amber-700 bg-amber-50 border-amber-200";
    return "text-rose-700 bg-rose-50 border-rose-200";
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Giám sát Cổng API Gateway &amp; Lưu lượng
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Giám sát proxy thời gian thực, giới hạn lưu lượng động và bảo vệ dải mạng phòng thi (T1-C-M0-02).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer bg-white px-3 py-2 rounded-pill border border-slate-200 shadow-sm">
            <input
              type="checkbox"
              checked={isAutoRefresh}
              onChange={(e) => setIsAutoRefresh(e.target.checked)}
              className="w-3.5 h-3.5 text-blue-600 rounded focus:ring-blue-500"
            />
            <span>Tự làm mới (5s)</span>
          </label>

          <button
            type="button"
            onClick={() => loadAllGatewayData()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-pill shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
          </button>

          <button
            type="button"
            onClick={() => setIsRateLimitModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-pill shadow-brand transition-all"
          >
            <Sliders className="w-4 h-4" />
            Cấu hình Rate Limit
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl border text-sm transition-all ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Gateway Status */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Trạng Thái Cổng Gateway</span>
            <span className="flex h-2.5 w-2.5 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${metrics?.telemetry_source === "KONG_LIVE" ? "bg-emerald-400" : "bg-amber-400"} opacity-75`} />
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${metrics?.telemetry_source === "KONG_LIVE" ? "bg-emerald-500" : "bg-amber-500"}`} />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {metrics?.status || "UNKNOWN"}
            </span>
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
              metrics?.telemetry_source === "KONG_LIVE"
                ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                : "text-amber-700 bg-amber-50 border-amber-200"
            }`}>
              {metrics?.telemetry_source === "KONG_LIVE" ? "Kong Trực tuyến" : "Chưa có telemetry"}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {metrics?.kong_telemetry?.is_live
              ? `Kong Port 8001 trực tiếp (${metrics.kong_telemetry.total_requests} reqs)`
              : "Không kết nối được Kong Admin API; số liệu đang để trống."}
          </p>
        </div>

        {/* Card 2: Current Traffic RPS */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Lưu Lượng Yêu Cầu</span>
            <Zap className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {metrics?.total_rps == null ? "Chưa có telemetry" : `${metrics.total_rps} req/s`}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {metrics?.kong_telemetry?.is_live
              ? `${metrics.kong_telemetry.connections_active} active (R:${metrics.kong_telemetry.connections_reading} W:${metrics.kong_telemetry.connections_writing})`
              : "Không có số liệu kết nối từ Kong."}
          </p>
        </div>

        {/* Card 3: Average Latency */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Độ trễ trung bình</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {metrics?.average_latency_ms == null ? "—" : `${metrics.average_latency_ms} ms`}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium border ${getLatencyBadgeColor(
                metrics?.average_latency_ms ?? 999
              )}`}
            >
              p95: {metrics?.p95_latency_ms == null ? "—" : `${metrics.p95_latency_ms} ms`}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Xanh: &lt;100ms | Vàng: 100-300ms</p>
        </div>

        {/* Card 4: Success Rate */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tỷ lệ thành công</span>
            <Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tracking-tight">
              {metrics?.success_rate_pct == null ? "—" : `${metrics.success_rate_pct}%`}
            </span>
            <span className="text-xs text-slate-500 font-mono">HTTP 2xx/3xx</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Tỷ lệ từ chối biên 4xx/5xx:{" "}
            {metrics?.success_rate_pct == null
              ? "—"
              : `${Number((100 - metrics.success_rate_pct).toFixed(1))}%`}
          </p>
        </div>
      </div>

      <GatewayServiceModulesTable
        modules={modules}
        getLatencyBadgeColor={getLatencyBadgeColor}
      />

      {/* Two Column Layout: Rate Limiting & Exam IP Whitelist */}
      <GatewayRateLimitPanel
        rateLimits={rateLimits}
        whitelists={ipWhitelist}
        onOpenRateLimitModal={() => setIsRateLimitModalOpen(true)}
        onOpenAddWhitelistModal={() => setIsAddWhitelistModalOpen(true)}
        onDeleteWhitelist={(item) => void handleDeleteWhitelist(item)}
      />

      {/* Modals */}
      <RateLimitModal
        isOpen={isRateLimitModalOpen}
        onClose={() => setIsRateLimitModalOpen(false)}
        currentConfig={rateLimits}
        onSuccess={() => {
          showNotification("success", "Đã áp dụng hạn mức lưu lượng trên cổng API Gateway.");
          loadAllGatewayData();
        }}
      />

      <AddIpWhitelistModal
        isOpen={isAddWhitelistModalOpen}
        onClose={() => setIsAddWhitelistModalOpen(false)}
        onSuccess={() => {
          showNotification("success", "Đã thêm dải IP phòng thi vào danh sách cho phép.");
          loadAllGatewayData();
        }}
      />
    </div>
  );
};
