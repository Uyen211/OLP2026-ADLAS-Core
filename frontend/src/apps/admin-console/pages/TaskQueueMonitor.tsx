// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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
import { Badge, Button, Card } from "../../../components/ui";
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
    if (
      !window.confirm(
        `Discard failed dead-letter event '${item.event_type}' (${item.id})?`
      )
    ) {
      return;
    }

    try {
      await WorkflowService.discardDlqEvent(item.id);
      showNotification(
        "success",
        `Dead-letter event ${item.id.slice(0, 8)} discarded.`
      );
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-6 h-6 text-sky-link shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-ink tracking-tight">
              Event Bus &amp; Background Workers Monitor
            </h1>
          </div>
          <p className="text-sm text-ink-secondary mt-1">
            Hàng đợi outbox trong cơ sở dữ liệu, trạng thái retry/DLQ và số lượng tác vụ
            theo event type.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            }
            onClick={() => loadAllQueueData()}
          >
            Refresh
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

      {/* Dead-Letter Queue (DLQ) Alert Card */}
      <Card
        padding="lg"
        className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="w-5 h-5 text-semantic-danger"
              aria-hidden="true"
            />
            <h2 className="font-display font-bold text-ink text-sm">
              Dead-Letter Queue (DLQ) Failure Isolation
            </h2>
          </div>
          <Badge variant={dlqItems.length > 0 ? "danger" : "success"}>
            {dlqItems.length > 0 ? `${dlqItems.length} FAILED EVENTS` : "QUEUE CLEAR"}
          </Badge>
        </div>

        <div className="mt-4">
          {dlqItems.length === 0 ? (
            <div className="p-6 text-center bg-sky-whisper rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)]">
              <CheckCircle2
                className="w-8 h-8 text-semantic-success mx-auto mb-2"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold text-ink">
                No events currently isolated in DLQ
              </p>
              <p className="text-xs text-ink-secondary mt-0.5">
                Failed messages exceeding 3 Exponential Backoff retries (Rule BR-SYS-09)
                will be routed here for technical inspection.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dlqItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 bg-semantic-danger-bg border border-[var(--status-danger-border)] rounded-[var(--radius-md)] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono text-xs font-bold text-semantic-danger"
                        translate="no"
                      >
                        {item.event_type}
                      </span>
                      <Badge variant="danger">
                        <span className="font-mono tabular-nums">
                          Attempts: {item.retry_attempts}/3
                        </span>
                      </Badge>
                    </div>
                    <p className="text-xs text-semantic-danger font-mono">
                      {item.error_message}
                    </p>
                    <div className="text-xs text-ink-secondary font-mono tabular-nums">
                      ID: <span className="text-ink">{item.id}</span> | Isolated at:{" "}
                      {new Date(item.created_at).toLocaleTimeString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={retryingId === item.id}
                      onClick={() => handleRetryDlq(item)}
                      leftIcon={
                        <RotateCw
                          className={`w-3.5 h-3.5 ${
                            retryingId === item.id ? "animate-spin" : ""
                          }`}
                        />
                      }
                    >
                      {retryingId === item.id ? "Re-dispatching…" : "Retry Event"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleDiscardDlq(item)}
                      className="p-1.5 rounded-[var(--radius-sm)] text-ink-secondary hover:text-semantic-danger hover:bg-canvas transition-colors"
                      title="Discard event"
                      aria-label={`Discard event ${item.event_type}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Two Column Layout: Persisted outbox work & recent events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Active Background Tasks */}
        <Card
          padding="lg"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-sky-link" aria-hidden="true" />
              <h2 className="font-display font-bold text-ink text-sm">
                Outbox work theo trạng thái
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-ink-secondary">
              {tasks.reduce(
                (count, task) => count + task.pending_count + task.processing_count,
                0
              )}{" "}
              đang chờ/xử lý
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {tasks.length === 0 ? (
              <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-sky-whisper p-6 text-center text-xs text-ink-secondary">
                Hiện không có outbox event ở trạng thái chờ, đang xử lý hoặc lỗi.
              </div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.event_type}
                  className="p-3.5 bg-sky-whisper rounded-[var(--radius-md)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex justify-between items-center gap-3 text-xs">
                    <span
                      className="font-mono font-semibold text-ink break-all"
                      translate="no"
                    >
                      {task.event_type}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-xs text-ink-muted">
                      {new Date(task.snapshot_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums text-ink-secondary">
                    <span>
                      Pending: <strong className="text-ink">{task.pending_count}</strong>
                    </span>
                    <span>
                      Processing:{" "}
                      <strong className="text-ink">{task.processing_count}</strong>
                    </span>
                    <span className={task.failed_count ? "text-semantic-danger" : ""}>
                      Failed: <strong>{task.failed_count}</strong>
                    </span>
                    <span>
                      Retries: <strong className="text-ink">{task.retry_count}</strong>
                    </span>
                  </div>
                  {task.oldest_pending_at && (
                    <p className="text-xs font-mono tabular-nums text-ink-secondary">
                      Pending lâu nhất:{" "}
                      {new Date(task.oldest_pending_at).toLocaleString()}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Right Column: Recent Outbox Events */}
        <Card
          padding="lg"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-sky-link" aria-hidden="true" />
                <h2 className="font-display font-bold text-ink text-sm">
                  Recent Outbox events
                </h2>
              </div>
              <Badge variant="neutral">DB snapshot</Badge>
            </div>

            <div className="mt-4 divide-y divide-[var(--border-subtle)] max-h-80 overflow-y-auto pr-1">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="py-2.5 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono font-bold text-ink"
                        translate="no"
                      >
                        {ev.event_type}
                      </span>
                      <span
                        className="text-xs font-mono px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-sky-mist text-ink-secondary"
                        translate="no"
                      >
                        {ev.aggregate_type}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted font-mono truncate max-w-xs">
                      Nội dung payload được ẩn trong màn hình quản trị.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono tabular-nums text-xs text-ink-muted">
                      {new Date(ev.created_at).toLocaleTimeString()}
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
              ))}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] text-xs text-ink-secondary flex items-center gap-1.5">
            <Activity
              className="w-3.5 h-3.5 text-semantic-success shrink-0"
              aria-hidden="true"
            />
            <span>
              Trạng thái phản ánh bản ghi outbox đã lưu; không bao gồm queue AI chưa có
              persistence.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
};
