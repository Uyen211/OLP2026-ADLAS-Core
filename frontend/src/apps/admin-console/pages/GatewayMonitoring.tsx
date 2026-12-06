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

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Sliders,
  Zap,
} from "lucide-react";
import { FrostedPageHeader } from "../../../components/layouts";
import { Badge, Button, ConfirmDialog, GlassSurfaceCard } from "../../../components/ui";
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
  const [metrics, setMetrics] = useState<GatewayMetrics | null>(null);
  const [modules, setModules] = useState<ServiceModuleHealth[]>([]);
  const [rateLimits, setRateLimits] = useState<RateLimitConfig | null>(null);
  const [ipWhitelist, setIpWhitelist] = useState<IpWhitelistEntry[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isAutoRefresh, setIsAutoRefresh] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [isRateLimitModalOpen, setIsRateLimitModalOpen] = useState(false);
  const [isAddWhitelistModalOpen, setIsAddWhitelistModalOpen] = useState(false);
  const [pendingDeleteIp, setPendingDeleteIp] = useState<IpWhitelistEntry | null>(null);
  const [deletingIp, setDeletingIp] = useState(false);

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => setNotification(null), 5000);
  };

  const loadAllGatewayData = useCallback(async () => {
    const [metricsRes, modulesRes, rateLimitsRes, whitelistRes] = await Promise.allSettled([
      GatewayService.getMetrics(),
      GatewayService.getModulesHealth(),
      GatewayService.getRateLimits(),
      GatewayService.listIpWhitelist(),
    ]);

    if (metricsRes.status === "fulfilled") setMetrics(metricsRes.value);
    if (modulesRes.status === "fulfilled") setModules(modulesRes.value);
    if (rateLimitsRes.status === "fulfilled") setRateLimits(rateLimitsRes.value);
    if (whitelistRes.status === "fulfilled") setIpWhitelist(whitelistRes.value);

    setLastUpdatedAt(new Date());

    const firstRejected = [metricsRes, modulesRes, rateLimitsRes, whitelistRes].find(
      (item): item is PromiseRejectedResult => item.status === "rejected"
    );
    if (firstRejected) {
      showNotification(
        "error",
        firstRejected.reason instanceof Error
          ? firstRejected.reason.message
          : "Một số chỉ số Gateway tạm thời không phản hồi."
      );
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    void loadAllGatewayData().finally(() => setIsLoading(false));
  }, [loadAllGatewayData]);

  useEffect(() => {
    if (!isAutoRefresh) return;
    const interval = window.setInterval(() => {
      void loadAllGatewayData();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [isAutoRefresh, loadAllGatewayData]);

  const confirmDeleteWhitelist = async () => {
    if (!pendingDeleteIp) return;
    setDeletingIp(true);
    try {
      await GatewayService.deleteIpWhitelist(pendingDeleteIp.cidr);
      showNotification(
        "success",
        `Đã xóa dải IP ${pendingDeleteIp.cidr} khỏi danh sách phòng thi.`
      );
      setPendingDeleteIp(null);
      void loadAllGatewayData();
    } catch (err: unknown) {
      if (err instanceof Error) showNotification("error", err.message);
    } finally {
      setDeletingIp(false);
    }
  };

  const getLatencyBadgeColor = (ms: number) => {
    if (ms < 100) return "text-[#2E7D5B] bg-[#ECFDF5] border-[#A7F3D0]";
    if (ms <= 300) return "text-[#B47B1E] bg-[#FFFBEB] border-[#FDE68A]";
    return "text-[#C83246] bg-[#FFF1F2] border-[#FECDD3]";
  };

  return (
    <div className="space-y-6">
      <div className="sticky top-[68px] z-20">
        <FrostedPageHeader
          title="Giám sát Cổng API Gateway & Lưu lượng"
          description="Giám sát proxy thời gian thực, giới hạn lưu lượng động và bảo vệ dải mạng phòng thi."
          badge={
            lastUpdatedAt ? (
              <Badge variant="neutral" className="font-mono tabular-nums">
                Cập nhật: {lastUpdatedAt.toLocaleTimeString("vi-VN")}
              </Badge>
            ) : undefined
          }
          actions={
            <>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer bg-white/85 px-3 py-2 rounded-[10px] border border-[rgba(15,23,42,0.1)]">
                <input
                  type="checkbox"
                  checked={isAutoRefresh}
                  onChange={(e) => setIsAutoRefresh(e.target.checked)}
                  className="w-3.5 h-3.5 text-[#0284C7] rounded"
                />
                <span>Tự làm mới (5s)</span>
              </label>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadAllGatewayData()}
                loading={isLoading}
                leftIcon={<RefreshCw className="w-4 h-4 text-[#0284C7]" />}
              >
                Làm mới
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsRateLimitModalOpen(true)}
                leftIcon={<Sliders className="w-4 h-4" />}
              >
                Cấu hình Giới hạn lưu lượng...
              </Button>
            </>
          }
        />
      </div>

      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-3 p-4 rounded-[14px] border text-sm ${
            notification.type === "success"
              ? "bg-[#ECFDF5]/92 border-[#A7F3D0] text-[#1E5B42]"
              : "bg-[#FFF1F2]/92 border-[#FECDD3] text-[#9F1239]"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#2E7D5B]" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-[#C83246]" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <GlassSurfaceCard variant="glass" padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Trạng thái Gateway
            </span>
            <span className="flex h-2.5 w-2.5 relative">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full ${
                  metrics?.telemetry_source === "KONG_LIVE" ? "bg-[#2E7D5B]" : "bg-[#B47B1E]"
                } opacity-75`}
              />
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  metrics?.telemetry_source === "KONG_LIVE" ? "bg-[#2E7D5B]" : "bg-[#B47B1E]"
                }`}
              />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2 flex-wrap">
            <span className="font-numeric text-2xl font-bold text-[#0F172A]">
              {metrics?.status || "UNKNOWN"}
            </span>
            <Badge variant={metrics?.telemetry_source === "KONG_LIVE" ? "success" : "warning"}>
              {metrics?.telemetry_source === "KONG_LIVE" ? "Kong Trực tuyến" : "Chưa có telemetry"}
            </Badge>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1.5 tabular-nums">
            {metrics?.kong_telemetry?.is_live
              ? `Kong Port 8001 (${metrics.kong_telemetry.total_requests} reqs)`
              : "Chưa kết nối được Kong Admin API."}
          </p>
        </GlassSurfaceCard>

        <GlassSurfaceCard variant="glass" padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Lưu lượng yêu cầu
            </span>
            <Zap className="w-4 h-4 text-[#0284C7]" />
          </div>
          <div className="mt-3">
            <span className="font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">
              {metrics?.total_rps == null ? "—" : `${metrics.total_rps} req/s`}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1.5 tabular-nums">
            {metrics?.kong_telemetry?.is_live
              ? `${metrics.kong_telemetry.connections_active} kết nối (R:${metrics.kong_telemetry.connections_reading} W:${metrics.kong_telemetry.connections_writing})`
              : "Không có số liệu kết nối từ Kong."}
          </p>
        </GlassSurfaceCard>

        <GlassSurfaceCard variant="glass" padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Độ trễ trung bình
            </span>
            <Clock className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2 flex-wrap">
            <span className="font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">
              {metrics?.average_latency_ms == null ? "—" : `${metrics.average_latency_ms} ms`}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-mono font-semibold border tabular-nums ${getLatencyBadgeColor(
                metrics?.average_latency_ms ?? 999
              )}`}
            >
              p95: {metrics?.p95_latency_ms == null ? "—" : `${metrics.p95_latency_ms} ms`}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1.5">Xanh: &lt;100ms | Vàng: 100–300ms</p>
        </GlassSurfaceCard>

        <GlassSurfaceCard variant="glass" padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Tỷ lệ thành công
            </span>
            <Activity className="w-4 h-4 text-[#2E7D5B]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">
              {metrics?.success_rate_pct == null ? "—" : `${metrics.success_rate_pct}%`}
            </span>
            <span className="text-xs text-[#64748B] font-mono">HTTP 2xx/3xx</span>
          </div>
          <p className="text-[11px] text-[#64748B] mt-1.5 tabular-nums">
            Từ chối biên 4xx/5xx:{" "}
            {metrics?.success_rate_pct == null
              ? "—"
              : `${Number((100 - metrics.success_rate_pct).toFixed(1))}%`}
          </p>
        </GlassSurfaceCard>
      </div>

      <GatewayServiceModulesTable
        modules={modules}
        getLatencyBadgeColor={getLatencyBadgeColor}
      />

      <GatewayRateLimitPanel
        rateLimits={rateLimits}
        whitelists={ipWhitelist}
        onOpenRateLimitModal={() => setIsRateLimitModalOpen(true)}
        onOpenAddWhitelistModal={() => setIsAddWhitelistModalOpen(true)}
        onDeleteWhitelist={(item) => setPendingDeleteIp(item)}
      />

      <RateLimitModal
        isOpen={isRateLimitModalOpen}
        onClose={() => setIsRateLimitModalOpen(false)}
        currentConfig={rateLimits}
        onSuccess={() => {
          showNotification("success", "Đã áp dụng hạn mức lưu lượng trên cổng API Gateway.");
          void loadAllGatewayData();
        }}
      />

      <AddIpWhitelistModal
        isOpen={isAddWhitelistModalOpen}
        onClose={() => setIsAddWhitelistModalOpen(false)}
        onSuccess={() => {
          showNotification("success", "Đã thêm dải IP phòng thi vào danh sách cho phép.");
          void loadAllGatewayData();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteIp)}
        onClose={() => !deletingIp && setPendingDeleteIp(null)}
        onConfirm={confirmDeleteWhitelist}
        title="Xóa dải IP khỏi danh sách phòng thi?"
        description={
          pendingDeleteIp
            ? `Xóa dải IP '${pendingDeleteIp.cidr}' (${pendingDeleteIp.description}) khỏi danh sách cho phép?`
            : ""
        }
        confirmLabel="Xóa dải IP"
        variant="danger"
        loading={deletingIp}
      />
    </div>
  );
};
