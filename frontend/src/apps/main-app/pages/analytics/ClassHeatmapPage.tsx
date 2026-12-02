/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, BarChart3, RefreshCw, ShieldAlert } from "lucide-react";

import { TeacherLayout } from "../../layouts/TeacherLayout";
import {
  type AtRiskListResponse,
  type AtRiskStudent,
  type MissedQuestion,
  type CellDetail,
  type CellStatus,
  type HeatmapCell,
  type HeatmapMatrixResponse,
  type SourceFilter,
  heatmapService,
} from "../../../../services/heatmapService";

const STATUS_STYLE: Record<CellStatus, string> = {
  NO_DATA: "bg-slate-100 text-slate-500 border-slate-200",
  MASTERED: "bg-emerald-50 text-emerald-800 border-emerald-300",
  CAUTION: "bg-amber-50 text-amber-800 border-amber-300",
  BLIND_SPOT: "bg-rose-50 text-rose-800 border-rose-400",
};

const STATUS_LABEL: Record<CellStatus, string> = {
  NO_DATA: "Chưa có dữ liệu",
  MASTERED: "Nắm vững",
  CAUTION: "Cần lưu ý",
  BLIND_SPOT: "Điểm mù",
};

const SOURCE_OPTIONS: { value: SourceFilter; label: string }[] = [
  { value: "ALL", label: "Tất cả nguồn" },
  { value: "ASSESSMENT", label: "Chỉ Trắc nghiệm" },
  { value: "SOCRATIC", label: "Chỉ đối thoại Socratic" },
];

function cellKey(cell: HeatmapCell) {
  return `${cell.week_number}:${cell.lo_id}`;
}

function QuestionResults({ questions }: { questions: MissedQuestion[] }) {
  return (
    <ul className="mt-2 space-y-2">
      {questions.map((question, index) => (
        <li key={index} className="rounded-lg border border-slate-200 p-2.5 text-xs">
          <div className="font-semibold text-slate-800">{question.question_text}</div>
          <div className="mt-1 text-rose-700">Tỷ lệ sai {question.wrong_rate}%</div>
          {Object.entries(question.distractor_rates).map(([option, rate]) => (
            <div key={option}>Đáp án nhiễu {option} · {rate}%</div>
          ))}
        </li>
      ))}
    </ul>
  );
}

export const ClassHeatmapPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const [activeTab, setActiveTab] = useState<"heatmap" | "at-risk">("heatmap");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("ALL");
  const [matrix, setMatrix] = useState<HeatmapMatrixResponse | null>(null);
  const [atRisk, setAtRisk] = useState<AtRiskListResponse | null>(null);
  const [preferredCellKey, setPreferredCellKey] = useState<string | null>(null);
  const [preferredWeek, setPreferredWeek] = useState<number | null>(null);
  const [cellResult, setCellResult] = useState<{ cell: HeatmapCell; detail: CellDetail | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recipient, setRecipient] = useState<AtRiskStudent | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  const sendReminder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!recipient || !message.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      await heatmapService.sendReminder(courseId, recipient.student_id, message.trim());
      setNotice(`Đã gửi nhắc nhở riêng đến ${recipient.full_name}.`);
      setRecipient(null);
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi nhắc nhở.");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!courseId) return;
    let current = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      heatmapService.getHeatmap(courseId, sourceFilter),
      heatmapService.getAtRiskStudents(courseId),
    ]).then(([heatmapRes, atRiskRes]) => {
      if (!current) return;
      setMatrix(heatmapRes);
      setAtRisk(atRiskRes);
    }).catch((err) => {
      if (current) setError(
        err instanceof Error
          ? err.message
          : "Không thể tải dữ liệu chẩn đoán sư phạm. Vui lòng thử lại."
      );
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [courseId, sourceFilter]);

  const handleRecompute = async () => {
    if (!courseId) return;
    setRecomputing(true);
    try {
      const refreshed = await heatmapService.recomputeHeatmap(courseId);
      setMatrix(refreshed);
      setPreferredWeek(null);
      setSourceFilter("ALL");
      const atRiskRes = await heatmapService.getAtRiskStudents(courseId);
      setAtRisk(atRiskRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Làm mới chẩn đoán thất bại.");
    } finally {
      setRecomputing(false);
    }
  };

  const cellLookup = useMemo(() => {
    const map = new Map<string, HeatmapCell>();
    if (matrix?.course_id !== courseId || matrix.source_filter !== sourceFilter) return map;
    for (const cell of matrix.cells) {
      map.set(cellKey(cell), cell);
    }
    return map;
  }, [courseId, matrix, sourceFilter]);

  const focusedCell = useMemo(() => {
    const preferred = preferredCellKey ? cellLookup.get(preferredCellKey) : undefined;
    if (preferred && preferred.status !== "NO_DATA") return preferred;
    const cells = [...cellLookup.values()].filter((cell) => cell.status !== "NO_DATA");
    return cells.sort((a, b) =>
      Number(a.is_low_coverage) - Number(b.is_low_coverage)
      || (b.adjusted_rate ?? 0) - (a.adjusted_rate ?? 0)
    )[0];
  }, [cellLookup, preferredCellKey]);

  useEffect(() => {
    if (!focusedCell) return;
    let current = true;
    const { week_number: week, lo_id: loId } = focusedCell;
    void heatmapService.getCellDetail(courseId, week, loId, sourceFilter)
      .then((detail) => {
        if (current) setCellResult({ cell: focusedCell, detail });
      })
      .catch(() => {
        if (current) setCellResult({ cell: focusedCell, detail: null });
      });
    return () => { current = false; };
  }, [courseId, focusedCell, sourceFilter]);

  const activeDetail = cellResult?.cell === focusedCell ? cellResult : null;
  const selectedCell = activeDetail?.detail;
  const planWeek = preferredWeek !== null && matrix?.weeks.includes(preferredWeek)
    ? preferredWeek
    : focusedCell?.week_number ?? matrix?.weeks[0];
  const weekPlan = matrix?.teaching_plans.find((plan) => plan.week_number === planWeek);

  if (matrix?.course_id !== courseId) {
    return (
      <TeacherLayout>
        <p role={error ? "alert" : "status"} className="p-6 text-sm text-slate-700">
          {error ?? "Đang tải dữ liệu môn học…"}
        </p>
      </TeacherLayout>
    );
  }

  return (
    <TeacherLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 font-mm-display text-2xl font-bold text-[#0F2236]">
              <BarChart3 className="h-6 w-6 text-[#0284C7]" />
              Chẩn Đoán Sư Phạm & Điểm Mù Lớp Học
            </h1>
            {matrix && (
              <p className="mt-1 text-xs text-slate-500">
                Cập nhật lúc: {new Date(matrix.updated_at).toLocaleString("vi-VN")}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleRecompute()}
            disabled={recomputing || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${recomputing ? "animate-spin" : ""}`} />
            {recomputing ? "Đang tính lại..." : "Làm mới chẩn đoán"}
          </button>
        </div>

        {matrix && matrix.unmapped_lo_count > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Có <strong>{matrix.unmapped_lo_count}</strong> câu hỏi / điểm dừng chưa gắn Chuẩn đầu
              ra (LO) nên chưa được đưa vào ma trận Heatmap.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("heatmap")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === "heatmap"
                  ? "bg-[#0F2236] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              Ma trận Điểm mù (Heatmap)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("at-risk")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
                activeTab === "at-risk"
                  ? "bg-[#0F2236] text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              Cảnh báo Học tập (Riêng tư)
              {atRisk ? ` (${atRisk.at_risk_count})` : ""}
            </button>
          </div>

          {activeTab === "heatmap" && (
            <div className="flex gap-1.5">
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={sourceFilter === opt.value}
                  disabled={recomputing}
                  onClick={() => {
                    setSourceFilter(opt.value);
                    setPreferredWeek(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                    sourceFilter === opt.value
                      ? "border-[#0284C7] bg-[#E0F2FE] text-[#0369A1]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Đang tổng hợp dữ liệu chẩn đoán...
          </div>
        ) : activeTab === "heatmap" ? (
          !focusedCell ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
              Dữ liệu học tập đang được thu thập. Bản đồ nhiệt chẩn đoán sẽ tự động hiển thị sau khi
              sinh viên hoàn thành các bài học và bài kiểm tra đầu tiên.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.57fr)]">
                <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                          <th className="p-2">Tuần</th>
                          {matrix.los.map((lo) => (
                            <th key={lo.id} className="p-2 text-center" title={lo.description}>
                              {lo.code}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {matrix.weeks.map((week) => (
                          <tr key={week} className="border-b border-slate-100">
                            <td className="p-2 font-semibold text-slate-700">Tuần {week}</td>
                            {matrix.los.map((lo) => {
                              const cell = cellLookup.get(`${week}:${lo.id}`);
                              if (!cell) {
                                return (
                                  <td key={lo.id} className="p-1.5 text-center text-xs text-slate-400">
                                    -
                                  </td>
                                );
                              }
                              const style = STATUS_STYLE[cell.status];
                              const borderStyle = cell.is_low_coverage ? "border-dashed opacity-80" : "";
                              const isSelected = cell === focusedCell;
                              return (
                                <td key={lo.id} className="p-1.5">
                                  <button
                                    type="button"
                                    disabled={cell.status === "NO_DATA"}
                                    aria-pressed={isSelected}
                                    aria-label={`Tuần ${week}, ${lo.code}, ${STATUS_LABEL[cell.status]}${cell.adjusted_rate === null ? "" : `, ${cell.adjusted_rate}%`}`}
                                    onClick={() => { setPreferredCellKey(cellKey(cell)); setPreferredWeek(null); }}
                                    className={`min-w-[4rem] w-full rounded-xl border-2 px-2 py-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-default ${style} ${borderStyle} ${isSelected ? "ring-2 ring-inset ring-sky-700 opacity-100" : "enabled:hover:border-sky-600"}`}
                                  >
                                    <div className="font-bold">
                                      {cell.adjusted_rate !== null ? `${cell.adjusted_rate}%` : "N/A"}
                                    </div>
                                    <div className="mt-0.5 text-[10px]">
                                      Mẫu {cell.sample_size}
                                    </div>
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-emerald-200 border border-emerald-400" />
                      Nắm vững (&lt; 20%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-amber-200 border border-amber-400" />
                      Cần lưu ý (20% – 40%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-rose-200 border border-rose-400" />
                      Điểm mù (&gt; 40%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded border-2 border-dashed border-slate-400" />
                      Mẫu nhỏ (&lt; 20% sĩ số)
                    </span>
                  </div>
                  {focusedCell && (
                    <a href="#heatmap-cell-detail" className="mt-4 inline-block text-sm font-semibold text-sky-800 underline underline-offset-4 lg:hidden">
                      Xem chi tiết ô đã chọn
                    </a>
                  )}
                </div>

                <section
                  id="heatmap-cell-detail"
                  aria-labelledby="heatmap-cell-heading"
                  tabIndex={-1}
                  className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-[76px] lg:flex lg:max-h-[calc(100dvh-96px)] lg:flex-col"
                >
                  <div className="space-y-3 p-4">
                    <h2 id="heatmap-cell-heading" className="font-mm-display text-base font-bold text-[#0F2236]">
                      Chi tiết ô chẩn đoán
                    </h2>
                    {focusedCell && (
                      <div className={`rounded-xl border px-3 py-2 ${STATUS_STYLE[focusedCell.status]}`}>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <h3 className="text-sm font-bold">Tuần {focusedCell.week_number} · {focusedCell.lo_code}</h3>
                          <strong className="text-xl font-bold tabular-nums">{focusedCell.adjusted_rate}%</strong>
                        </div>
                        <p className="mt-0.5 text-xs">
                          {STATUS_LABEL[focusedCell.status]} · Mẫu {focusedCell.sample_size} · Sĩ số {focusedCell.total_students}
                          {focusedCell.is_low_coverage && " · Mẫu nhỏ"}
                        </p>
                      </div>
                    )}
                    {!activeDetail ? (
                      <p role="status" className="text-sm text-slate-600">Đang tải chi tiết…</p>
                    ) : !selectedCell ? (
                      <p role="alert" className="text-sm text-slate-600">Không tải được chi tiết ô. Hãy chọn một ô khác.</p>
                    ) : selectedCell.teaching_advice && (
                      <div className="border-l-2 border-sky-600 pl-3 text-sm text-slate-700">
                        <h3 className="font-bold text-[#0F2236]">Nên làm gì?</h3>
                        <p className="mt-1 break-words leading-relaxed">{selectedCell.teaching_advice}</p>
                      </div>
                    )}
                    {focusedCell && (
                      <a
                        href="#heatmap-week-plan"
                        onClick={() => setPreferredWeek(focusedCell.week_number)}
                        className="inline-block text-sm font-semibold text-sky-800 underline underline-offset-4"
                      >
                        Xem kế hoạch tuần này
                      </a>
                    )}
                  </div>
                  {selectedCell && (
                    <div className="space-y-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-700 lg:min-h-0 lg:overflow-y-auto">
                      <p className="break-words">{selectedCell.learning_objective}</p>
                      {selectedCell.difficult_concepts.length > 0 && (
                        <ul aria-label="Khái niệm cần củng cố" className="list-disc break-words pl-5">
                          {selectedCell.difficult_concepts.map((concept) => <li key={concept}>{concept}</li>)}
                        </ul>
                      )}
                      {selectedCell.avg_attempts_to_pass !== null && (
                        <p className="text-xs text-slate-600">
                          Số lần thử trung bình để vượt điểm dừng: {selectedCell.avg_attempts_to_pass}
                        </p>
                      )}
                      <div>
                        <h3 className="text-xs font-bold uppercase text-slate-600">Câu hỏi sai nhiều nhất trong ô</h3>
                        {selectedCell.top_misconceptions.length > 0 ? (
                          <QuestionResults questions={selectedCell.top_misconceptions} />
                        ) : (
                          <p className="mt-2 text-xs text-slate-600">Chưa ghi nhận câu hỏi sai nổi bật.</p>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <section
                id="heatmap-week-plan"
                aria-labelledby="heatmap-plan-heading"
                tabIndex={-1}
                className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="heatmap-plan-heading" className="font-mm-display text-base font-bold text-[#0F2236]">
                    Kế hoạch giảng dạy bổ khuyết
                  </h2>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    Tuần xem kế hoạch
                    <select
                      value={planWeek ?? ""}
                      onChange={(event) => setPreferredWeek(Number(event.target.value))}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900"
                    >
                      {matrix.weeks.map((week) => <option key={week} value={week}>Tuần {week}</option>)}
                    </select>
                  </label>
                </div>
                {weekPlan ? (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-xl bg-sky-50 px-4 py-3 text-sm text-slate-800">
                      <h3 className="font-bold text-[#0F2236]">Việc nên làm trong tuần {weekPlan.week_number}</h3>
                      <p className="mt-1 break-words leading-relaxed">{weekPlan.teaching_advice}</p>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0F2236]">Câu hỏi sai nhiều nhất trong tuần</h3>
                      <QuestionResults questions={weekPlan.top_questions} />
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-600">Chưa có câu hỏi sai nổi bật trong tuần này với nguồn đang chọn.</p>
                )}
              </section>
            </div>
          )
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p role="status" className="text-sm text-emerald-700">{notice}</p>
            {recipient && (
              <form onSubmit={sendReminder} className="mb-4 space-y-2">
                <label htmlFor="private-reminder" className="block font-semibold">
                  Nhắc nhở riêng cho {recipient.full_name}
                </label>
                <textarea id="private-reminder" value={message} maxLength={1000} required
                  onChange={(event) => setMessage(event.target.value)}
                  className="block w-full rounded border p-2" />
                <button type="submit" disabled={sending || !message.trim()} className="mr-4 underline">
                  {sending ? "Đang gửi…" : "Gửi nhắc nhở"}
                </button>
                <button type="button" disabled={sending} onClick={() => setRecipient(null)}>Hủy</button>
              </form>
            )}
            {!atRisk || atRisk.students.length === 0 ? (
              <p className="p-4 text-center text-sm text-slate-500">
                Hiện chưa ghi nhận sinh viên nào nằm trong nhóm nguy cơ học vụ.
              </p>
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                    <th className="p-2">MSSV</th>
                    <th className="p-2">Họ tên</th>
                    <th className="p-2">Tiến độ học liệu</th>
                    <th className="p-2">Chuyên cần</th>
                    <th className="p-2">Bài tập gần nhất</th>
                    <th className="p-2">LO gặp khó khăn</th>
                    <th className="p-2">Lý do cảnh báo</th>
                    <th className="p-2">Hỗ trợ</th>
                  </tr>
                </thead>
                <tbody>
                  {atRisk.students.map((s) => (
                    <tr key={s.student_id} className="border-b border-slate-100">
                      <td className="p-2 font-mono text-xs">{s.student_code ?? "—"}</td>
                      <td className="p-2 font-semibold text-slate-800">{s.full_name}</td>
                      <td className="p-2">{s.progress_percent === null ? "—" : `${s.progress_percent}%`}</td>
                      <td className="p-2">{s.attendance_score ?? "—"}</td>
                      <td className="p-2">{s.latest_assignment_score ?? "—"}</td>
                      <td className="p-2 text-xs">
                        {s.weak_lo_codes.length > 0 ? s.weak_lo_codes.join(", ") : "-"}
                      </td>
                      <td className="p-2 text-xs text-rose-700">{s.risk_reasons.join("; ")}</td>
                      <td className="p-2">
                        <button type="button" className="text-sky-800 underline" disabled={sending}
                          onClick={() => { setRecipient(s); setMessage(""); setNotice(""); }}>
                          Soạn nhắc nhở riêng
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </TeacherLayout>
  );
};
