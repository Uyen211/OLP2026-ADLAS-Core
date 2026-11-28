/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CalendarClock, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { httpRequest } from "../../../../services/httpClient";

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
    attendance: number | null;
    materials: Count | null;
    assignments: Count | null;
    quizzes: Count | null;
    weeks: (Count & { id: string; title: string })[] | null;
  };
  todo: Task[];
  unavailable_sources: string[];
};

const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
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

export function StudentDashboard({ courseId }: { courseId: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let current = true;
    setFailed(false);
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
        {failed ? "Không thể tải tổng quan." : "Đang tải tổng quan…"}
        {failed && <button type="button" onClick={refresh} className="ml-3 font-semibold text-indigo-700 underline">Thử lại</button>}
      </div>
    );
  }

  const { progress, todo, unavailable_sources: unavailable } = data;
  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      {(failed || unavailable.length > 0) && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 lg:col-span-2">
          {failed ? "Chưa thể làm mới. Đang hiển thị dữ liệu lần tải trước." : "Một phần dữ liệu tạm thời chưa tải được."}
          <button type="button" onClick={refresh} className="min-h-[44px] px-2 font-semibold underline">Thử lại</button>
        </div>
      )}
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="student-todo-title">
        <h2 id="student-todo-title" className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <CalendarClock aria-hidden="true" className="h-5 w-5 text-indigo-700" /> Việc cần làm
        </h2>
        {!todo.length ? (
          <p className="mt-3 text-sm text-slate-600">
            {unavailable.some((source) => source !== "materials") ? "Chưa thể xác nhận danh sách việc cần làm." : "Không có việc sắp đến hạn."}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {(showAll ? todo : todo.slice(0, 3)).map((task) => (
              <li key={`${task.kind}-${task.id}`} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words font-semibold text-slate-900">{task.kind === "viva" ? "Vấn đáp · " : ""}{task.title}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {task.opens_at ? `Mở lúc ${dateTime.format(new Date(task.opens_at))}`
                      : task.due_at ? `${task.state === "late" ? "Hạn chót" : "Hạn"} ${dateTime.format(new Date(task.due_at))} · ${timeLeft(task.due_at, clock + offset)}`
                        : task.state === "late" ? "Đã qua hạn nộp"
                        : task.state === "pending" ? "Vấn đáp đang được chuẩn bị" : "Có thể thực hiện ngay"}
                  </p>
                </div>
                {task.path && (
                  <Link to={task.path} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-indigo-700 px-3 text-sm font-semibold text-white hover:bg-indigo-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700">
                    {taskAction(task)} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
        {todo.length > 3 && (
          <button type="button" aria-expanded={showAll} className="min-h-[44px] text-sm font-semibold text-indigo-700 underline" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Thu gọn" : `Xem tất cả ${todo.length} việc`}
          </button>
        )}
      </section>
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="student-progress-title">
        <h2 id="student-progress-title" className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-indigo-700" /> Tiến độ môn học
        </h2>
        {progress.percent === null ? (
          <p className="mt-3 text-sm text-slate-600">{unavailable.length ? "Chưa thể tính tiến độ toàn môn." : "Chưa có hoạt động."}</p>
        ) : (
          <div className="mt-3">
            <p className="text-3xl font-bold tabular-nums text-indigo-800">{progress.percent}%</p>
            <progress className="mt-2 h-2 w-full accent-indigo-700" aria-label="Tiến độ môn học" value={progress.percent} max={100} />
          </div>
        )}
        <dl className="mt-3 space-y-2 text-sm">
          {metrics.map(([key, label]) => (
            <div key={key} className="flex justify-between gap-3">
              <dt className="text-slate-600">{label}</dt>
              <dd className="text-right font-semibold text-slate-900">
                {progress[key] ? `${progress[key].completed}/${progress[key].total}` : "Tạm thời không tải được"}
              </dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-slate-100 pt-2">
            <dt className="text-slate-600">Chuyên cần tạm tính</dt>
            <dd className="text-right font-semibold text-slate-900">
              {progress.attendance === null ? "Chưa có dữ liệu" : `${decimal.format(progress.attendance)}/10`}
            </dd>
          </div>
        </dl>
        {!!progress.weeks?.length && (
          <details className="mt-3 border-t border-slate-100">
            <summary className="cursor-pointer py-3 text-sm font-semibold text-indigo-700">Xem theo tuần</summary>
            <ul className="space-y-2 text-sm text-slate-700">
              {progress.weeks.map((week) => (
                <li key={week.id} className="flex justify-between gap-3">
                  <span className="break-words">{week.title}</span>
                  <span className="shrink-0 tabular-nums">{week.completed}/{week.total} học liệu</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
