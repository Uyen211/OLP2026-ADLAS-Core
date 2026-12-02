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
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Radio,
  RefreshCw,
  RotateCw,
  Trash2,
  Zap,
} from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { WorkflowService } from "../../../services/workflowService";
import {
  TaskQueueSummary,
  DeadLetterItem,
  OutboxEventItem,
} from "../../../types/workflow";

export const TaskQueueMonitor: React.FC = () => {
  const [events, setEvents] = useState<OutboxEventItem[]>([]);
  const [tasks, setTasks] = useState<TaskQueueSummary[]>([]);
  const [dlqItems, setDlqItems] = useState<DeadLetterItem[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const loadAllQueueData = useCallback(async () => {
    try {
      const [eventsData, tasksData, dlqData] = await Promise.all([
        WorkflowService.getOutboxEvents(15),
        WorkflowService.getActiveTasks(),
        WorkflowService.getDlqEvents(),
      ]);

      setEvents(eventsData);
      setTasks(tasksData);
      setDlqItems(dlqData);
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    loadAllQueueData().finally(() => setIsLoading(false));
  }, [loadAllQueueData]);

  // Handle Retry DLQ Event
  const handleRetryDlq = async (item: DeadLetterItem) => {
    setRetryingId(item.id);
    try {
      const res = await WorkflowService.retryDlqEvent(item.id);
      showNotification("success", res.message);
      loadAllQueueData();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setRetryingId(null);
    }
  };

  // Handle Discard DLQ Event
  const handleDiscardDlq = async (item: DeadLetterItem) => {
    if (!window.confirm(`Hủy bỏ sự kiện lỗi '${item.event_type}' (${item.id})?`)) {
      return;
    }

    try {
      await WorkflowService.discardDlqEvent(item.id);
      showNotification("success", `Đã loại bỏ sự kiện lỗi ${item.id.slice(0, 8)}.`);
      loadAllQueueData();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Giám sát Hàng đợi Sự kiện &amp; Tiến trình Nền
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Hàng đợi outbox trong cơ sở dữ liệu, trạng thái retry/DLQ và số lượng tác vụ theo event type.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => loadAllQueueData()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-pill shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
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

      {/* Dead-Letter Queue (DLQ) Alert Card (BR-SYS-09) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <h3 className="font-bold text-slate-900 text-sm">Hàng đợi Sự kiện Lỗi (DLQ)</h3>
          </div>
          <Badge variant={dlqItems.length > 0 ? "danger" : "success"}>
            {dlqItems.length > 0 ? `${dlqItems.length} SỰ KIỆN LỖI` : "HÀNG ĐỢI SẠCH"}
          </Badge>
        </div>

        <div className="mt-4">
          {dlqItems.length === 0 ? (
            <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">Hiện không có sự kiện lỗi nào trong DLQ</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Các thông điệp lỗi vượt quá 3 lần thử lại (Quy tắc BR-SYS-09) sẽ được cách ly tại đây để xử lý.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dlqItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 bg-rose-50/50 border border-rose-200 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-rose-900">{item.event_type}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                        Số lần thử: {item.retry_attempts}/3
                      </span>
                    </div>
                    <p className="text-xs text-rose-700 font-mono">{item.error_message}</p>
                    <div className="text-[11px] text-slate-500">
                      ID: <span className="font-mono text-slate-700">{item.id}</span> | Cách ly lúc:{" "}
                      {new Date(item.created_at).toLocaleTimeString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      disabled={retryingId === item.id}
                      onClick={() => handleRetryDlq(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-pill shadow-sm transition-all disabled:opacity-50"
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${retryingId === item.id ? "animate-spin" : ""}`} />
                      {retryingId === item.id ? "Đang gửi lại..." : "Thử lại sự kiện"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDiscardDlq(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-100 transition-colors"
                      title="Loại bỏ sự kiện"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Two Column Layout: Persisted outbox work & recent events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Active Background Tasks */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Outbox work theo trạng thái</h3>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {tasks.reduce((count, task) => count + task.pending_count + task.processing_count, 0)} đang chờ/xử lý
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                Hiện không có outbox event ở trạng thái chờ, đang xử lý hoặc lỗi.
              </div>
            ) : tasks.map((task) => (
              <div key={task.event_type} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                <div className="flex justify-between items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-800 break-all">{task.event_type}</span>
                  <span className="shrink-0 text-[10px] text-slate-400">{new Date(task.snapshot_at).toLocaleTimeString()}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <span>Pending: <b>{task.pending_count}</b></span>
                  <span>Processing: <b>{task.processing_count}</b></span>
                  <span className={task.failed_count ? "text-rose-700" : ""}>Failed: <b>{task.failed_count}</b></span>
                  <span>Retries: <b>{task.retry_count}</b></span>
                </div>
                {task.oldest_pending_at && <p className="text-[10px] text-slate-500">Pending lâu nhất: {new Date(task.oldest_pending_at).toLocaleString()}</p>}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Transactional Outbox Live Stream (BR-SYS-08) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Sự kiện Outbox gần đây</h3>
              </div>
              <Badge variant="neutral">Ảnh chụp DB</Badge>
            </div>

            <div className="mt-4 divide-y divide-slate-100 max-h-80 overflow-y-auto pr-1">
              {events.map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{ev.event_type}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                        {ev.aggregate_type}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono truncate max-w-xs">
                      Nội dung payload được ẩn trong màn hình quản trị.
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(ev.created_at).toLocaleTimeString()}
                    </span>
                    <div className="mt-0.5">
                      <Badge variant={ev.status === "FAILED" ? "danger" : ev.status === "COMPLETED" ? "success" : "warning"}>{ev.status}</Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            <span>Trạng thái phản ánh bản ghi outbox đã lưu; không bao gồm queue AI chưa có persistence.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
