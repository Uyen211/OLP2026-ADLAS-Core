// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCheck, Clock3, RefreshCw } from "lucide-react";
import { notificationService, type DashboardTask } from "../../../../services/notificationService";
import { Badge, Button, EmptyState, ErrorState, Skeleton } from "../../../../components/ui";

const TASK_KIND_LABEL: Record<DashboardTask["kind"], string> = {
  ASSIGNMENT: "Cần nộp",
  VIVA: "Vấn đáp",
  SUBMISSION_REVIEW: "Cần chấm",
  GROUP_REQUEST: "Yêu cầu nhóm",
};

const STATE_LABEL: Record<DashboardTask["state"], string> = {
  OVERDUE: "Quá hạn",
  UPCOMING: "Sắp đến hạn",
  PENDING: "Đang chờ xử lý",
};

export const DashboardTasksPanel: React.FC = () => {
  const [items, setItems] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const response = await notificationService.dashboardTasks();
      setItems(response.items);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const overdueCount = items.filter((item) => item.state === "OVERDUE").length;

  return (
    <aside
      aria-label="Việc cần làm"
      className="h-fit rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-5 xl:sticky xl:top-20"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-coral-text)]">
              Tổng quan
            </p>
            {overdueCount > 0 && (
              <Badge variant="danger">{overdueCount} quá hạn</Badge>
            )}
          </div>
          <h2 className="mt-1 font-display text-lg font-semibold text-[var(--color-ink)]">
            Việc cần làm
          </h2>
          <p className="mt-1 text-xs leading-5 text-[var(--color-muted-ink)]">
            Công việc theo môn học và vai trò của bạn.
          </p>
        </div>
        <Button
          variant="icon-only"
          size="sm"
          onClick={() => void refresh()}
          aria-label="Tải lại việc cần làm"
        >
          <RefreshCw size={16} />
        </Button>
      </div>

      {loading ? (
        <div role="status" className="mt-4 space-y-3" aria-label="Đang tải việc cần làm">
          {[1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-16 w-full rounded-[var(--radius-md)]" />
          ))}
        </div>
      ) : failed ? (
        <div className="mt-4">
          <ErrorState
            title="Chưa tải được danh sách."
            message="Không thể đồng bộ công việc lúc này. Vui lòng thử lại."
            onRetry={() => void refresh()}
            retryLabel="Thử lại"
          />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={<CheckCheck className="h-5 w-5 text-[var(--color-success)]" />}
            title="Bạn đã theo kịp công việc"
            description="Khi có hạn nộp, Viva hoặc bài cần chấm, nội dung sẽ xuất hiện ở đây."
          />
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                to={item.target_url}
                className="group block rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper)]/60 p-3.5 transition-colors hover:border-[var(--color-cobalt)] hover:bg-[var(--color-paper-white)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={item.state === "OVERDUE" ? "danger" : "info"}>
                    {TASK_KIND_LABEL[item.kind]}
                  </Badge>
                  <ArrowUpRight
                    size={15}
                    className="shrink-0 text-[var(--color-muted-ink)] transition-colors group-hover:text-[var(--color-cobalt)]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-cobalt)]">
                  {item.title}
                </p>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--color-muted-ink)]">
                  {item.course_name} · {item.body}
                </p>
                <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--color-muted-ink)] tabular-nums">
                  <Clock3 size={12} aria-hidden="true" />
                  <span>
                    {item.due_at
                      ? new Date(item.due_at).toLocaleString("vi-VN")
                      : STATE_LABEL[item.state]}
                  </span>
                  <span
                    className={
                      item.state === "OVERDUE"
                        ? "ml-auto font-sans font-semibold text-[var(--color-danger)]"
                        : "ml-auto font-sans font-medium text-[var(--color-muted-ink)]"
                    }
                  >
                    {STATE_LABEL[item.state]}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
};
