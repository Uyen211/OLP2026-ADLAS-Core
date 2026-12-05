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
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  RefreshCw,
  RotateCw,
  Trash2,
  Zap,
} from "lucide-react";
import { FrostedPageHeader } from "../../../components/layouts";
import {
  Badge,
  Button,
  ConfirmDialog,
  GlassSurfaceCard,
} from "../../../components/ui";
import { WorkflowService } from "../../../services/workflowService";
import {
  DeadLetterItem,
  OutboxEventItem,
  TaskQueueSummary,
} from "../../../types/workflow";

export const TaskQueueMonitor: React.FC = () => {
  const [events, setEvents] = useState<OutboxEventItem[]>([]);
  const [tasks, setTasks] = useState<TaskQueueSummary[]>([]);
  const [dlqItems, setDlqItems] = useState<DeadLetterItem[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [pendingDiscardItem, setPendingDiscardItem] = useState<DeadLetterItem | null>(null);
  const [discarding, setDiscarding] = useState(false);

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => setNotification(null), 5000);
  };

  const loadAllQueueData = useCallback(async () => {
    const [eventsRes, tasksRes, dlqRes] = await Promise.allSettled([
      WorkflowService.getOutboxEvents(15),
      WorkflowService.getActiveTasks(),
      WorkflowService.getDlqEvents(),
    ]);

    if (eventsRes.status === "fulfilled") setEvents(eventsRes.value);
    if (tasksRes.status === "fulfilled") setTasks(tasksRes.value);
    if (dlqRes.status === "fulfilled") setDlqItems(dlqRes.value);

    const firstRejected = [eventsRes, tasksRes, dlqRes].find(
      (item): item is PromiseRejectedResult => item.status === "rejected"
    );
    if (firstRejected) {
      showNotification(
        "error",
        firstRejected.reason instanceof Error
          ? firstRejected.reason.message
          : "Một số hàng đợi sự kiện tạm thời không phản hồi."
      );
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    void loadAllQueueData().finally(() => setIsLoading(false));
  }, [loadAllQueueData]);

  const handleRetryDlq = async (item: DeadLetterItem) => {
    setRetryingId(item.id);
    try {
      const res = await WorkflowService.retryDlqEvent(item.id);
      showNotification("success", res.message);
      void loadAllQueueData();
    } catch (err: unknown) {
      if (err instanceof Error) showNotification("error", err.message);
    } finally {
      setRetryingId(null);
    }
  };

  const confirmDiscardDlq = async () => {
    if (!pendingDiscardItem) return;
    setDiscarding(true);
    try {
      await WorkflowService.discardDlqEvent(pendingDiscardItem.id);
      showNotification(
        "success",
        `Đã loại bỏ sự kiện lỗi ${pendingDiscardItem.id.slice(0, 8)}.`
      );
      setPendingDiscardItem(null);
      void loadAllQueueData();
    } catch (err: unknown) {
      if (err instanceof Error) showNotification("error", err.message);
    } finally {
      setDiscarding(false);
    }
  };

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Giám sát Hàng đợi Sự kiện & Tiến trình nền"
        description="Theo dõi luồng Outbox trong cơ sở dữ liệu, trạng thái xử lý và cách ly sự kiện lỗi (DLQ)."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadAllQueueData()}
            loading={isLoading}
            leftIcon={<RefreshCw className="w-4 h-4 text-[#0284C7]" />}
          >
            Làm mới
          </Button>
        }
      />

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

      {/* Stage 1 & 2: Outbox Stream & Active Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassSurfaceCard variant="glass" padding="lg" className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#0284C7]" />
                <h3 className="font-display font-bold text-[#0F172A] text-sm">
                  1. Sự kiện Outbox gần đây
                </h3>
              </div>
              <Badge variant="neutral">Ảnh chụp DB</Badge>
            </div>

            <div className="mt-4 divide-y divide-[rgba(15,23,42,0.06)] max-h-80 overflow-y-auto scroll-contain pr-1">
              {events.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#64748B]">
                  Chưa có bản ghi Outbox gần đây.
                </p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[#0F172A]">{ev.event_type}</span>
                        <Badge variant="neutral" className="font-mono text-[10px]">
                          {ev.aggregate_type}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B] font-mono truncate max-w-xs">
                        Payload được bảo mật trong màn hình quản trị.
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                        {new Date(ev.created_at).toLocaleTimeString("vi-VN")}
                      </span>
                      <div className="mt-1">
                        <Badge
                          variant={
                            ev.status === "FAILED"
                              ? "danger"
                              : ev.status === "COMPLETED"
                              ? "success"
                              : "warning"
                          }
                        >
                          {ev.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[rgba(15,23,42,0.07)] text-[11px] text-[#64748B] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#2E7D5B]" />
            <span>Trạng thái phản ánh bản ghi Outbox đã lưu bền vững.</span>
          </div>
        </GlassSurfaceCard>

        <GlassSurfaceCard variant="glass" padding="lg">
          <div className="flex items-center justify-between pb-3 border-b border-[rgba(15,23,42,0.08)]">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#0284C7]" />
              <h3 className="font-display font-bold text-[#0F172A] text-sm">
                2. Tác vụ theo trạng thái
              </h3>
            </div>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              {tasks.reduce((count, task) => count + task.pending_count + task.processing_count, 0)}{" "}
              đang chờ / xử lý
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {tasks.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[rgba(15,23,42,0.14)] bg-white/60 p-6 text-center text-xs text-[#64748B]">
                Hiện không có tác vụ Outbox nào đang chờ hoặc lỗi.
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.event_type}
                  className="p-3.5 bg-white/80 rounded-[12px] border border-[rgba(15,23,42,0.08)] space-y-2"
                >
                  <div className="flex justify-between items-center gap-3 text-xs">
                    <span className="font-mono font-semibold text-[#0F172A] break-all">
                      {task.event_type}
                    </span>
                    <span className="shrink-0 text-[10px] font-mono text-[#64748B] tabular-nums">
                      {new Date(task.snapshot_at).toLocaleTimeString("vi-VN")}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums text-[#475569]">
                    <span>Chờ: <b className="text-[#0F172A]">{task.pending_count}</b></span>
                    <span>Đang chạy: <b className="text-[#0284C7]">{task.processing_count}</b></span>
                    <span className={task.failed_count ? "text-[#C83246]" : ""}>
                      Lỗi: <b>{task.failed_count}</b>
                    </span>
                    <span>Thử lại: <b className="text-[#0F172A]">{task.retry_count}</b></span>
                  </div>
                  {task.oldest_pending_at && (
                    <p className="text-[11px] font-mono text-[#64748B]">
                      Chờ lâu nhất từ: {new Date(task.oldest_pending_at).toLocaleString("vi-VN")}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </GlassSurfaceCard>
      </div>

      {/* Stage 3: Dead-Letter Queue (DLQ) */}
      <GlassSurfaceCard variant="glass" padding="lg">
        <div className="flex items-center justify-between pb-3 border-b border-[rgba(15,23,42,0.08)]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C83246]" />
            <h3 className="font-display font-bold text-[#0F172A] text-sm">
              3. Hàng đợi Sự kiện Lỗi (DLQ)
            </h3>
          </div>
          <Badge variant={dlqItems.length > 0 ? "danger" : "success"}>
            {dlqItems.length > 0 ? `${dlqItems.length} sự kiện lỗi` : "Hàng đợi sạch"}
          </Badge>
        </div>

        <div className="mt-4">
          {dlqItems.length === 0 ? (
            <div className="p-6 text-center bg-white/60 rounded-[12px] border border-dashed border-[rgba(15,23,42,0.14)]">
              <CheckCircle2 className="w-7 h-7 text-[#2E7D5B] mx-auto mb-2" />
              <p className="text-xs font-semibold text-[#0F172A]">
                Hiện không có sự kiện lỗi nào trong DLQ
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Các thông điệp lỗi vượt quá 3 lần thử lại (BR-SYS-09) sẽ được cách ly tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dlqItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 bg-[#FFF1F2]/85 border border-[#FECDD3] rounded-[14px] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#9F1239]">
                        {item.event_type}
                      </span>
                      <Badge variant="danger" className="font-mono text-[10px]">
                        Thử: {item.retry_attempts}/3
                      </Badge>
                    </div>
                    <p className="text-xs text-[#881337] font-mono">{item.error_message}</p>
                    <div className="text-[11px] text-[#64748B] tabular-nums">
                      ID: <span className="font-mono text-[#0F172A]">{item.id}</span> · Cách ly lúc:{" "}
                      {new Date(item.created_at).toLocaleTimeString("vi-VN")}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={retryingId === item.id}
                      onClick={() => void handleRetryDlq(item)}
                      leftIcon={<RotateCw className="w-3.5 h-3.5" />}
                    >
                      Thử lại
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPendingDiscardItem(item)}
                      leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#C83246]" />}
                    >
                      Hủy bỏ...
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </GlassSurfaceCard>

      <ConfirmDialog
        isOpen={Boolean(pendingDiscardItem)}
        onClose={() => !discarding && setPendingDiscardItem(null)}
        onConfirm={confirmDiscardDlq}
        title="Hủy bỏ sự kiện lỗi khỏi DLQ?"
        description={
          pendingDiscardItem
            ? `Hủy bỏ vĩnh viễn sự kiện '${pendingDiscardItem.event_type}' (${pendingDiscardItem.id})?`
            : ""
        }
        confirmLabel="Hủy bỏ sự kiện"
        variant="danger"
        loading={discarding}
      />
    </div>
  );
};
