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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowUpRight, CheckCheck, Clock3, RefreshCw } from "lucide-react";
import { notificationService, type DashboardTask } from "../../../../services/notificationService";

const TASK_KIND_LABEL: Record<DashboardTask["kind"], string> = {
  ASSIGNMENT: "Cần nộp",
  VIVA: "Vấn đáp",
  SUBMISSION_REVIEW: "Cần chấm",
  GROUP_REQUEST: "Yêu cầu nhóm",
  QUIZ: "Kiểm tra",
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

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <aside aria-label="Việc cần làm" className="h-fit rounded-2xl border border-mm-border bg-white p-4 shadow-sm xl:sticky xl:top-20">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-mm-blue-primary">Tổng quan</p>
          <h2 className="mt-1 font-mm-display text-lg font-bold text-mm-heading">Việc cần làm</h2>
          <p className="mt-1 text-xs leading-5 text-mm-text-secondary">Công việc theo môn học và vai trò của bạn.</p>
        </div>
        <button type="button" onClick={() => void refresh()} aria-label="Tải lại việc cần làm" className="rounded-lg p-2 text-mm-text-secondary hover:bg-mm-bg hover:text-mm-heading">
          <RefreshCw size={16} />
        </button>
      </div>

      {loading ? (
        <div role="status" className="mt-4 space-y-3" aria-label="Đang tải việc cần làm">
          {[1, 2, 3].map((key) => <div key={key} className="h-16 animate-pulse rounded-xl bg-mm-bg" />)}
        </div>
      ) : failed ? (
        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <p className="flex items-center gap-2 font-semibold"><AlertCircle size={16} /> Chưa tải được danh sách.</p>
          <button type="button" onClick={() => void refresh()} className="mt-2 text-xs font-bold underline">Thử lại</button>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4 rounded-xl bg-mm-bg px-4 py-6 text-center">
          <CheckCheck className="mx-auto h-6 w-6 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold text-mm-heading">Bạn đã theo kịp công việc</p>
          <p className="mt-1 text-xs leading-5 text-mm-text-secondary">Khi có hạn nộp, Viva hoặc bài cần chấm, nội dung sẽ xuất hiện ở đây.</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <Link to={item.target_url} className="group block rounded-xl border border-mm-border p-3 transition hover:border-mm-blue-primary/50 hover:bg-mm-blue-light/10">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-mm-blue-primary">{TASK_KIND_LABEL[item.kind]}</span>
                  <ArrowUpRight size={14} className="shrink-0 text-mm-text-muted group-hover:text-mm-blue-primary" />
                </div>
                <p className="mt-1 line-clamp-2 text-sm font-semibold text-mm-heading">{item.title}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-mm-text-secondary">{item.course_name} · {item.body}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-mm-text-muted">
                  <Clock3 size={12} />
                  {item.due_at ? new Date(item.due_at).toLocaleString("vi-VN") : STATE_LABEL[item.state]}
                  <span className={item.state === "OVERDUE" ? "ml-auto text-rose-700" : "ml-auto text-mm-text-muted"}>{STATE_LABEL[item.state]}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
};
