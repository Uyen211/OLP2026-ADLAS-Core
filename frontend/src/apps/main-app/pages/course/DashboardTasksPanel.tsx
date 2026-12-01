// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCheck, Clock3, RefreshCw, Sparkles } from "lucide-react";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughNotation } from "react-rough-notation";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
import {
  notificationService,
  type DashboardTask,
} from "../../../../services/notificationService";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
} from "../../../../components/ui";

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

type TaskFilter = "ALL" | "OVERDUE" | "UPCOMING";

export const DashboardTasksPanel: React.FC = () => {
  const [items, setItems] = useState<DashboardTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("ALL");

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
  const upcomingCount = items.filter((item) => item.state === "UPCOMING").length;

  const visibleItems = useMemo(() => {
    if (taskFilter === "ALL") return items;
    return items.filter((item) => item.state === taskFilter);
  }, [items, taskFilter]);

  return (
    <aside
      aria-label="Việc cần làm"
      className="h-fit rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-sky-ice/50 p-3 xl:sticky xl:top-[80px]"
    >
      <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas shadow-xs p-5">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-solar inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Nhịp nhiệm vụ
              </p>
              {overdueCount > 0 && (
                <Badge variant="danger">{overdueCount} quá hạn</Badge>
              )}
              {overdueCount === 0 && upcomingCount > 0 && (
                <Badge variant="sunshine">{upcomingCount} sắp hạn</Badge>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-ink">
                Việc cần làm
              </h2>
              <DoodleIcon
                name="clipboard-check"
                size={18}
                className="text-sky-link shrink-0"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              Cột mốc theo môn học và vai trò của bạn.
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

        {/* Interactive Priority Filter Strip when tasks exist */}
        {!loading && !failed && items.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Lọc nhiệm vụ">
            {(
              [
                { key: "ALL", label: "Tất cả", count: items.length },
                { key: "UPCOMING", label: "Sắp hạn", count: upcomingCount },
                { key: "OVERDUE", label: "Quá hạn", count: overdueCount },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                aria-pressed={taskFilter === opt.key}
                onClick={() => setTaskFilter(opt.key)}
                className={`px-2.5 py-1 rounded-pill text-xs font-semibold border transition-colors ${
                  taskFilter === opt.key
                    ? "bg-navy text-navy-on border-navy"
                    : "bg-sky-whisper text-ink-secondary border-[var(--border-subtle)] hover:bg-sky-mist hover:text-ink"
                }`}
              >
                {opt.label}{" "}
                <span className="font-mono tabular-nums opacity-85">
                  ({opt.count})
                </span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div
            role="status"
            className="mt-4 space-y-3"
            aria-label="Đang tải việc cần làm"
          >
            {[1, 2, 3].map((key) => (
              <Skeleton
                key={key}
                className="h-16 w-full rounded-[var(--radius-md)]"
              />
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
          <div className="mt-4 rounded-[var(--radius-md)] bg-sky-whisper border border-[var(--border-sky)] p-4 text-center space-y-2">
            <div className="flex justify-center" aria-hidden="true">
              <RoughDoodle variant="star" size={40} />
            </div>
            <EmptyState
              icon={<CheckCheck className="h-5 w-5 text-semantic-success" />}
              title="Bạn đã theo kịp công việc"
              description="Khi có hạn nộp, Viva hoặc bài cần chấm, nội dung sẽ xuất hiện ở đây."
            />
            <p className="hand-note text-base -rotate-1" aria-hidden="true">
              <RoughNotation
                type="highlight"
                show
                color="rgba(255, 194, 47, 0.42)"
                padding={2}
              >
                Mọi mốc học tập đều đúng nhịp!
              </RoughNotation>
            </p>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="mt-4 rounded-[var(--radius-md)] bg-sky-whisper border border-[var(--border-subtle)] p-4 text-center text-xs text-ink-secondary">
            Không có nhiệm vụ nào ở mục này.
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {visibleItems.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.target_url}
                  className="group block rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-3.5 transition-[transform,border-color,background-color,box-shadow] duration-[var(--duration-hover)] hover:-translate-y-0.5 hover:border-sky-cerulean hover:bg-canvas hover:shadow-xs active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Badge
                      variant={
                        item.state === "OVERDUE"
                          ? "danger"
                          : item.state === "UPCOMING"
                          ? "sunshine"
                          : "info"
                      }
                    >
                      {TASK_KIND_LABEL[item.kind]}
                    </Badge>
                    <ArrowUpRight
                      size={15}
                      className="shrink-0 text-ink-muted transition-transform duration-[var(--duration-hover)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-link"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold text-ink group-hover:text-sky-link">
                    {item.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                    {item.course_name} · {item.body}
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5 font-mono text-xs font-medium text-ink-secondary tabular-nums">
                    <Clock3 size={12} aria-hidden="true" />
                    <span>
                      {item.due_at
                        ? new Date(item.due_at).toLocaleString("vi-VN")
                        : STATE_LABEL[item.state]}
                    </span>
                    <span
                      className={
                        item.state === "OVERDUE"
                          ? "ml-auto font-sans font-semibold text-semantic-danger"
                          : "ml-auto font-sans font-medium text-ink-secondary"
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
      </div>
    </aside>
  );
};
