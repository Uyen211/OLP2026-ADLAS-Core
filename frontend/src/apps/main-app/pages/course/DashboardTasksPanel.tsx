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
import { Link } from "react-router-dom";
import { AlertCircle, ArrowUpRight, CheckCheck, Clock3, RefreshCw } from "lucide-react";
import { notificationService, type DashboardTask } from "../../../../services/notificationService";
import { Badge, GlassSurfaceCard } from "../../../../components/ui";

const TASK_KIND_LABEL: Record<DashboardTask["kind"], string> = {
  ASSIGNMENT: "Cần nộp",
  VIVA: "Vấn đáp Viva",
  SUBMISSION_REVIEW: "Cần chấm",
  GROUP_REQUEST: "Yêu cầu nhóm",
  QUIZ: "Kiểm tra",
};

const STATE_META: Record<
  DashboardTask["state"],
  { label: string; variant: "danger" | "warning" | "neutral" }
> = {
  OVERDUE: { label: "Quá hạn", variant: "danger" },
  UPCOMING: { label: "Sắp đến hạn", variant: "warning" },
  PENDING: { label: "Đang chờ", variant: "neutral" },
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

  return (
    <aside aria-label="Việc cần làm" className="h-fit xl:sticky xl:top-20">
      <GlassSurfaceCard variant="glass" padding="md" className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
              Nhắc việc học thuật
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-[#0F172A]">
              Việc cần làm
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
              Cập nhật theo môn học và vai trò hiện tại.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            aria-label="Tải lại việc cần làm"
            className="p-2 rounded-[10px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div role="status" className="space-y-2.5" aria-label="Đang tải việc cần làm">
            {[1, 2, 3].map((key) => (
              <div key={key} className="h-16 animate-pulse rounded-[12px] bg-[#E2E8F0]/60" />
            ))}
          </div>
        ) : failed ? (
          <div className="rounded-[12px] border border-[#FECDD3] bg-[#FFF1F2]/90 p-3.5 text-sm text-[#9F1239]">
            <p className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#C83246]" />
              Chưa tải được danh sách.
            </p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="mt-2 text-xs font-semibold text-[#C83246] underline"
            >
              Thử lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[12px] bg-[#F8FAFC]/90 border border-[rgba(15,23,42,0.06)] px-4 py-6 text-center">
            <div className="mx-auto w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center">
              <CheckCheck className="h-5 w-5 text-[#2E7D5B]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-sm font-semibold text-[#0F172A]">
              Bạn đã theo kịp công việc
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              Khi có hạn nộp, phiên Viva hoặc bài cần chấm, danh sách sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.target_url}
                  className="group block rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white/85 p-3.5 transition-all hover:border-[#BAE6FD] hover:bg-[#F0F9FF]/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#0284C7]">
                      {TASK_KIND_LABEL[item.kind]}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[#94A3B8] group-hover:text-[#0284C7]" />
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#0F172A]">
                    {item.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                    {item.course_name} · {item.body}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock3 className="w-3 h-3" aria-hidden="true" />
                      {item.due_at
                        ? new Date(item.due_at).toLocaleString("vi-VN")
                        : STATE_META[item.state].label}
                    </span>
                    <Badge variant={STATE_META[item.state].variant} className="text-[10px] px-2 py-0">
                      {STATE_META[item.state].label}
                    </Badge>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </GlassSurfaceCard>
    </aside>
  );
};
