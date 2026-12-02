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

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CalendarClock, CheckCircle2, Clock3, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { httpRequest } from "../../../../services/httpClient";
import {
  type GradeSummaryItem,
  type RadarSummary,
  StudentGradesAndRadar,
} from "./StudentDashboardPhase2";

type Count = { completed: number; total: number };
type Task = {
  id: string;
  title: string;
  kind: "assignment" | "quiz" | "viva";
  state: "upcoming" | "pending" | "late" | "resume" | "ready";
  path: string | null;
  opens_at: string | null;
  due_at: string | null;
};
type Dashboard = {
  server_time: string;
  progress: {
    percent: number | null;
    materials: Count | null;
    assignments: Count | null;
    quizzes: Count | null;
    weeks: (Count & { id: string; title: string })[] | null;
  };
  todo: Task[];
  unavailable_sources: string[];
  grades?: GradeSummaryItem[];
  radar?: RadarSummary | null;
};

const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const metrics = [
  ["materials", "Học liệu bắt buộc"],
  ["assignments", "Bài tập đã nộp"],
  ["quizzes", "Bài kiểm tra đã làm"],
] as const;

function timeLeft(timestamp: string, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(timestamp) - now) / 60_000));
  if (!minutes) return "Đã đến hạn";
  if (minutes < 60) return `Còn ${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `Còn ${hours} giờ ${minutes % 60} phút`
    : `Còn ${Math.floor(hours / 24)} ngày ${hours % 24} giờ`;
}

function taskAction(task: Task) {
  if (task.kind === "viva") return "Mở vấn đáp";
  if (task.state === "resume") return "Tiếp tục làm bài";
  if (task.kind === "quiz") return "Làm bài";
  return task.state === "late" ? "Nộp muộn" : "Nộp bài";
}

function taskStatus(task: Task) {
  if (task.state === "late") return { label: "Đã quá hạn", className: "bg-red-50 text-red-800" };
  if (task.state === "upcoming") return { label: "Chưa mở", className: "bg-sky-50 text-sky-900" };
  if (task.state === "resume") return { label: "Đang làm", className: "bg-amber-50 text-amber-900" };
  if (task.state === "ready") return { label: "Sẵn sàng", className: "bg-emerald-50 text-emerald-800" };
  return { label: "Cần hoàn thành", className: "bg-slate-100 text-slate-700" };
}

export function StudentDashboard({ courseId }: { courseId: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => {
    setRefreshing(true);
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    let current = true;
    setFailed(false);
    setRefreshing(true);
    void httpRequest<Dashboard>(`/courses/${courseId}/analytics/student-dashboard`)
      .then((result) => {
        if (!current) return;
        const received = Date.now();
        setOffset(Date.parse(result.server_time) - received);
        setClock(received);
        setData(result);
      })
      .catch(() => {
        if (current) setFailed(true);
      })
      .finally(() => {
        if (current) setRefreshing(false);
      });
    return () => { current = false; };
  }, [courseId, revision]);

  useEffect(() => {
    const tick = window.setInterval(() => setClock(Date.now()), 15_000);
    window.addEventListener("focus", refresh);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) refresh();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refresh]);

  useEffect(() => {
    if (!data) return;
    const serverTime = Date.parse(data.server_time);
    const boundaries = data.todo.flatMap((task) => [task.opens_at, task.due_at])
      .filter((value): value is string => value !== null)
      .map(Date.parse)
      .filter((value) => value >= serverTime);
    if (!boundaries.length) return;
    const delay = Math.min(...boundaries) - (Date.now() + offset) + 1000;
    if (delay > 2_147_483_647) return;
    const timer = window.setTimeout(refresh, Math.max(1000, delay));
    return () => window.clearTimeout(timer);
  }, [data, offset, refresh]);

  if (!data) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-white p-5 text-sm text-[var(--text-secondary)]" role={failed ? "alert" : "status"}>
        <p className="font-semibold text-[var(--text-primary)]">{failed ? "Chưa thể tải tổng quan môn học" : "Đang tải tổng quan…"}</p>
        <p className="mt-1">{failed ? "Kiểm tra kết nối rồi thử tải lại để xem việc cần làm và tiến độ." : "Đang tổng hợp hoạt động học tập của bạn."}</p>
        {failed && <button type="button" onClick={refresh} disabled={refreshing} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"><RefreshCw aria-hidden="true" className="h-4 w-4" />{refreshing ? " Đang tải lại…" : " Thử tải lại"}</button>}
      </div>
    );
  }

  const { progress, todo, unavailable_sources: unavailable } = data;
  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[var(--color-accent-ink)]">Tổng quan môn học</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Ưu tiên việc gần hạn, sau đó theo dõi tiến độ của bạn.</p>
        </div>
        <button type="button" onClick={refresh} disabled={refreshing} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-default)] bg-white px-3 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-tint)] disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]">
          <RefreshCw aria-hidden="true" className="h-4 w-4" /> {refreshing ? "Đang làm mới…" : "Làm mới"}
        </button>
      </div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {(failed || unavailable.length > 0) && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-sm text-amber-950 lg:col-span-2">
            <span>{failed ? "Không làm mới được. Bạn đang xem dữ liệu tải trước đó." : "Một phần dữ liệu chưa sẵn sàng; các số liệu còn lại vẫn được hiển thị."}</span>
            <button type="button" onClick={refresh} disabled={refreshing} className="min-h-11 rounded-lg px-3 font-semibold underline disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]">{refreshing ? "Đang tải lại…" : "Thử tải lại"}</button>
          </div>
        )}
        <section className="min-w-0 rounded-2xl border border-[var(--border-default)] bg-white p-4 shadow-sm sm:p-6" aria-labelledby="student-todo-title">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="student-todo-title" className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
                <CalendarClock aria-hidden="true" className="h-5 w-5 text-[var(--color-accent-ink)]" /> Việc cần làm
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">Tối đa 3 việc gần hạn nhất được ưu tiên ở đây.</p>
            </div>
            {todo.length > 0 && <span className="rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">{todo.length} việc</span>}
          </div>
          {!todo.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-tint)] px-4 py-5">
              <p className="font-semibold text-[var(--text-primary)]">{unavailable.some((source) => source !== "materials") ? "Chưa thể xác nhận danh sách việc cần làm" : "Không có việc sắp đến hạn"}</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{unavailable.some((source) => source !== "materials") ? "Thử tải lại sau ít phút. Tiến độ đang có vẫn được giữ bên cạnh." : "Khi có bài tập, bài kiểm tra hoặc vấn đáp, việc cần làm sẽ xuất hiện tại đây."}</p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border-default)]">
              {(showAll ? todo : todo.slice(0, 3)).map((task) => {
                const status = taskStatus(task);
                return (
                  <li key={`${task.kind}-${task.id}`} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-4 first:pt-3 last:pb-1">
                    <div className="min-w-0 flex-1 basis-48">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words font-semibold text-[var(--text-primary)]">{task.kind === "viva" ? "Vấn đáp · " : ""}{task.title}</p>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
                      </div>
                      <p className="mt-1 flex items-start gap-1.5 text-sm text-[var(--text-muted)]">
                        <Clock3 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          {task.opens_at ? `Mở lúc ${dateTime.format(new Date(task.opens_at))}`
                            : task.due_at ? <><span className="font-medium text-[var(--text-secondary)]">{task.state === "late" ? "Hạn cuối" : "Hạn nộp"}: </span><time dateTime={task.due_at}>{dateTime.format(new Date(task.due_at))}</time><span> · {timeLeft(task.due_at, clock + offset)}</span></>
                              : task.state === "late" ? "Đã qua hạn nộp"
                              : task.state === "pending" ? "Vấn đáp đang được chuẩn bị"
                              : "Có thể thực hiện ngay"}
                        </span>
                      </p>
                    </div>
                    {task.path && (
                      <Link to={task.path} className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] sm:w-auto">
                        {taskAction(task)} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {todo.length > 3 && (
            <button type="button" aria-expanded={showAll} className="mt-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-[var(--color-accent-ink)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Thu gọn danh sách" : `Xem tất cả ${todo.length} việc`}
            </button>
          )}
        </section>
        <section className="min-w-0 rounded-2xl border border-[var(--border-default)] bg-white p-4 shadow-sm sm:p-6" aria-labelledby="student-progress-title">
          <h2 id="student-progress-title" className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
            <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-[var(--color-accent-ink)]" /> Tiến độ môn học
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Tính từ học liệu bắt buộc, bài tập và bài kiểm tra đã áp dụng cho bạn.</p>
          {progress.percent === null ? (
            <div className="mt-4 rounded-xl bg-[var(--surface-tint)] p-4 text-sm text-[var(--text-secondary)]">{unavailable.length ? "Chưa thể tính tiến độ toàn môn. Các số liệu theo từng mục sẽ hiện khi nguồn dữ liệu sẵn sàng." : "Môn học chưa có hoạt động để tính tiến độ."}</div>
          ) : (
            <div className="mt-4 rounded-xl border border-[var(--border-sky)] bg-[var(--surface-tint)] p-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <span className="text-sm font-medium text-[var(--text-secondary)]">Hoàn thành toàn môn</span>
                <span className="text-3xl font-bold tabular-nums text-[var(--text-primary)]">{progress.percent}<span className="ml-0.5 text-xl">%</span></span>
              </div>
              <progress className="mt-3 h-2.5 w-full accent-amber-600" aria-label="Tiến độ môn học" value={progress.percent} max={100} />
            </div>
          )}
          <dl className="mt-4 grid gap-2 sm:grid-cols-2">
            {metrics.map(([key, label]) => (
              <div key={key} className="rounded-xl border border-[var(--border-default)] bg-white px-3 py-3">
                <dt className="text-sm text-[var(--text-muted)]">{label}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  {progress[key] ? <><span>{progress[key].completed}</span><span className="mx-1 text-sm font-normal text-[var(--text-muted)]">/</span><span>{progress[key].total}</span><span className="ml-1 text-sm font-normal text-[var(--text-muted)]">hoàn thành</span></> : <span className="text-sm font-medium">Tạm thời chưa có dữ liệu</span>}
                </dd>
              </div>
            ))}
          </dl>
          {!!progress.weeks?.length && (
            <details className="mt-4 border-t border-[var(--border-default)]">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-[var(--color-accent-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]">Xem tiến độ học liệu theo tuần</summary>
              <ul className="space-y-2 pb-2 text-sm text-[var(--text-secondary)]">
                {progress.weeks.map((week) => (
                  <li key={week.id} className="flex justify-between gap-3 rounded-lg bg-[var(--surface-tint)] px-3 py-2">
                    <span className="break-words">{week.title}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{week.completed}/{week.total}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
      <StudentGradesAndRadar
        courseId={courseId}
        grades={data.grades ?? []}
        radar={data.radar ?? null}
        gradesUnavailable={unavailable.includes("grades")}
      />
    </div>
  );
}
