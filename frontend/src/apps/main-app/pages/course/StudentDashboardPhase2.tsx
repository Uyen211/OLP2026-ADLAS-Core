/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Award, BellOff, Compass, FileText, MessageSquare, Mic, RotateCcw, X } from "lucide-react";
import { Link } from "react-router-dom";
import { httpRequest } from "../../../../services/httpClient";

export type GradeSummaryItem = {
  column_id: string;
  title: string;
  group_name: string;
  item_type: string;
  item_id: string | null;
  max_points: number;
  is_muted: boolean;
  score: number | null;
  graded_at: string | null;
  has_feedback: boolean;
  has_rubric: boolean;
  has_viva: boolean;
  has_bloom: boolean;
  audio_url: string | null;
};

export type RadarAxisItem = {
  key: string;
  label: string;
  score: number | null;
  evidence_count: number;
  suggested_material_path: string | null;
};

export type RadarSummary = {
  axes: RadarAxisItem[];
};

type BloomGroupItem = {
  bloom_level: string;
  earned_points: number;
  max_points: number;
  question_count: number;
};

type GradeDetail = {
  column_id: string;
  title: string;
  score: number | null;
  max_points: number;
  feedback: string | null;
  audio_url: string | null;
  rubric_items: Array<{
    title?: string;
    score?: number;
    max_points?: number;
    comment?: string;
  }>;
  viva_qa: Array<{
    index: number;
    question: string;
    answer: string | null;
  }>;
  bloom_status: "AVAILABLE" | "UNAVAILABLE" | "NOT_APPLICABLE";
  bloom_groups: BloomGroupItem[];
};

const BLOOM_LABELS: Record<string, string> = {
  REMEMBER: "Nhận biết",
  UNDERSTAND: "Thông hiểu",
  APPLY: "Vận dụng",
  ANALYZE: "Phân tích",
  EVALUATE: "Đánh giá",
  CREATE: "Sáng tạo",
};

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function RadarSvgChart({ axes }: { axes: RadarAxisItem[] }) {
  const cx = 140;
  const cy = 120;
  const radius = 80;
  const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  const allComplete = axes.length === 4 && axes.every((a) => a.score !== null);

  const pointAt = (idx: number, pct: number) => {
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return [cx + r * Math.cos(angles[idx]), cy + r * Math.sin(angles[idx])];
  };

  const polygonPoints = allComplete
    ? axes.map((a, i) => pointAt(i, a.score ?? 0).join(",")).join(" ")
    : "";

  return (
    <svg
      viewBox="0 0 280 240"
      className="mx-auto w-full max-w-[280px]"
      role="img"
      aria-label="Biểu đồ Radar 4 trục năng lực"
    >
      {[25, 50, 75, 100].map((level) => {
        const ring = angles.map((_, i) => pointAt(i, level).join(",")).join(" ");
        return (
          <polygon
            key={level}
            points={ring}
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1"
          />
        );
      })}
      {angles.map((_, i) => {
        const [x2, y2] = pointAt(i, 100);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={x2}
            y2={y2}
            stroke="#cbd5e1"
            strokeWidth="1"
          />
        );
      })}
      {allComplete && (
        <polygon
          points={polygonPoints}
          fill="rgba(37, 99, 235, 0.22)"
          stroke="#2563eb"
          strokeWidth="2"
        />
      )}
      {axes.slice(0, 4).map((axis, i) => {
        if (axis.score === null) return null;
        const [x, y] = pointAt(i, axis.score);
        return (
          <circle
            key={axis.key}
            cx={x}
            cy={y}
            r="4.5"
            fill="#1d4ed8"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        );
      })}
      {axes.slice(0, 4).map((axis, i) => {
        const [lx, ly] = pointAt(i, 118);
        const anchor = i === 1 ? "start" : i === 3 ? "end" : "middle";
        return (
          <text
            key={axis.key}
            x={lx}
            y={ly}
            textAnchor={anchor}
            className="fill-slate-700 text-[10px] font-semibold"
          >
            {axis.label}
          </text>
        );
      })}
    </svg>
  );
}

export function StudentGradesAndRadar({
  courseId,
  grades,
  radar,
  gradesUnavailable,
}: {
  courseId: string;
  grades: GradeSummaryItem[];
  radar: RadarSummary | null;
  gradesUnavailable: boolean;
}) {
  const [mutedNotice, setMutedNotice] = useState<string | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<GradeSummaryItem | null>(null);
  const [detail, setDetail] = useState<GradeDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [audioKey, setAudioKey] = useState(0);
  const [activeAxis, setActiveAxis] = useState<RadarAxisItem | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const closeSheet = useCallback(() => {
    setSelectedColumn(null);
    setDetail(null);
    setDetailError(null);
    setAudioFailed(false);
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus({ preventScroll: true });
    });
  }, []);

  const openDetail = (item: GradeSummaryItem, buttonEl: HTMLButtonElement) => {
    triggerRef.current = buttonEl;
    if (item.is_muted) {
      setMutedNotice(
        `"${item.title}": Bài tập này hiện đang trong quá trình chấm điểm và đối soát. Điểm số chính thức sẽ hiển thị đồng loạt sau khi Giảng viên công bố cho cả lớp.`
      );
      return;
    }
    setMutedNotice(null);
    setSelectedColumn(item);
    setDetail(null);
    setDetailError(null);
    setAudioFailed(false);
    setDetailLoading(true);
    void httpRequest<GradeDetail>(
      `/courses/${courseId}/analytics/grade-columns/${item.column_id}/detail`
    )
      .then((res) => setDetail(res))
      .catch(() => {
        setDetailError("Không thể tải chi tiết điểm lúc này. Có thể cột điểm đã được ẩn lại.");
      })
      .finally(() => setDetailLoading(false));
  };

  useEffect(() => {
    if (!selectedColumn) return;
    closeBtnRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSheet();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedColumn, closeSheet]);

  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      {/* Khu vực 3: Bảng điểm thành phần */}
      <section
        className="min-w-0 rounded-2xl border border-[var(--border-default)] bg-white p-4 shadow-sm sm:p-6"
        aria-labelledby="student-grades-title"
      >
        <h2
          id="student-grades-title"
          className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]"
        >
          <Award aria-hidden="true" className="h-5 w-5 text-[var(--color-accent-ink)]" /> Điểm thành phần
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Chỉ hiển thị điểm đã được Giảng viên công bố chính thức.
        </p>

        {mutedNotice && (
          <div
            role="status"
            className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"
          >
            <span>{mutedNotice}</span>
            <button
              type="button"
              onClick={() => setMutedNotice(null)}
              className="min-h-8 shrink-0 rounded px-2 text-xs font-semibold underline"
            >
              Đóng
            </button>
          </div>
        )}

        {gradesUnavailable ? (
          <div className="mt-4 rounded-xl bg-[var(--surface-tint)] p-4 text-sm text-[var(--text-secondary)]">
            Tạm thời chưa đọc được dữ liệu bảng điểm.
          </div>
        ) : !grades.length ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-tint)] p-4 text-sm text-[var(--text-muted)]">
            Chưa có đầu điểm nào trong môn học này.
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--border-default)]">
            {grades.map((item) => (
              <li
                key={item.column_id}
                className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0 flex-1 basis-44">
                  <p className="text-xs font-medium text-[var(--text-muted)]">{item.group_name}</p>
                  <p className="break-words font-semibold text-[var(--text-primary)]">{item.title}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.is_muted ? (
                    <button
                      type="button"
                      onClick={(e) => openDetail(item, e.currentTarget)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <BellOff aria-hidden="true" className="h-3.5 w-3.5" />
                      Đang chấm / Chưa công bố
                    </button>
                  ) : (
                    <>
                      <span className="text-base font-bold tabular-nums text-[var(--text-primary)]">
                        {item.score === null
                          ? "Chưa có điểm"
                          : `${decimal.format(item.score)} / ${decimal.format(item.max_points)}`}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => openDetail(item, e.currentTarget)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-white px-3 text-xs font-semibold text-[var(--color-accent-ink)] hover:bg-[var(--surface-tint)]"
                      >
                        <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                        Xem nhận xét
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Khu vực 4: Biểu đồ Radar 4 trục năng lực */}
      <section
        className="min-w-0 rounded-2xl border border-[var(--border-default)] bg-white p-4 shadow-sm sm:p-6"
        aria-labelledby="student-radar-title"
      >
        <h2
          id="student-radar-title"
          className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]"
        >
          <Compass aria-hidden="true" className="h-5 w-5 text-[var(--color-accent-ink)]" /> Năng lực 4 trục
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Tổng hợp từ các tiêu chí Rubric và Viva đã công bố.
        </p>

        {!radar ? (
          <div className="mt-4 rounded-xl bg-[var(--surface-tint)] p-4 text-sm text-[var(--text-secondary)]">
            Chưa có dữ liệu biểu đồ năng lực.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <RadarSvgChart axes={radar.axes} />

            <ul className="space-y-2">
              {radar.axes.map((axis) => (
                <li key={axis.key}>
                  <button
                    type="button"
                    onClick={() => setActiveAxis(activeAxis?.key === axis.key ? null : axis)}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--surface-tint)] px-3 py-2 text-left text-sm hover:border-[var(--color-primary)]"
                  >
                    <span className="font-semibold text-[var(--text-primary)]">{axis.label}</span>
                    <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">
                      {axis.score === null ? (
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          Chưa đủ minh chứng
                        </span>
                      ) : (
                        <>
                          <strong className="text-[var(--text-primary)]">{decimal.format(axis.score)}%</strong>{" "}
                          <span className="text-xs text-[var(--text-muted)]">({axis.evidence_count} bài)</span>
                        </>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {activeAxis && (
              <div className="rounded-xl border border-[var(--border-sky)] bg-[var(--surface-tint)] p-3 text-sm">
                <p className="font-semibold text-[var(--text-primary)]">{activeAxis.label}</p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {activeAxis.score === null
                    ? "Trục này chưa có tiêu chí Rubric hoặc Viva đã công bố được gắn ánh xạ."
                    : `Mức đạt hiện tại: ${decimal.format(activeAxis.score)}% từ ${activeAxis.evidence_count} hoạt động đã công bố.`}
                </p>
                {activeAxis.suggested_material_path && (
                  <Link
                    to={activeAxis.suggested_material_path}
                    className="mt-2 inline-flex min-h-10 items-center font-semibold text-[var(--color-accent-ink)] underline"
                  >
                    Mở học liệu gợi ý để cải thiện
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Bottom Sheet (Mobile) / Modal (Desktop): Chi tiết nhận xét, ghi âm, Rubric, Viva & Bloom */}
      {selectedColumn && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="grade-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSheet();
          }}
        >
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-default)] pb-3">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">{selectedColumn.group_name}</p>
                <h3 id="grade-detail-title" className="text-lg font-bold text-[var(--text-primary)]">
                  {selectedColumn.title}
                </h3>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeSheet}
                aria-label="Đóng chi tiết điểm"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading ? (
              <p className="py-6 text-sm text-[var(--text-muted)]">Đang tải chi tiết…</p>
            ) : detailError ? (
              <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{detailError}</div>
            ) : detail ? (
              <div className="mt-4 space-y-4 text-sm">
                <div className="rounded-xl bg-[var(--surface-tint)] p-3">
                  <span className="text-[var(--text-muted)]">Điểm chính thức: </span>
                  <strong className="text-base tabular-nums text-[var(--text-primary)]">
                    {detail.score === null
                      ? "Chưa có điểm"
                      : `${decimal.format(detail.score)} / ${decimal.format(detail.max_points)}`}
                  </strong>
                </div>

                <div>
                  <h4 className="font-semibold text-[var(--text-primary)]">Nhận xét của Giảng viên</h4>
                  <p className="mt-1 whitespace-pre-wrap text-[var(--text-secondary)]">
                    {detail.feedback || "Giảng viên chưa để lại nhận xét văn bản."}
                  </p>
                </div>

                {detail.audio_url && (
                  <div className="rounded-xl border border-[var(--border-default)] p-3">
                    <h4 className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <Mic className="h-4 w-4" /> Tệp ghi âm nhận xét
                    </h4>
                    {audioFailed ? (
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-red-700">
                        <span>Không phát được tệp ghi âm.</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAudioFailed(false);
                            setAudioKey((k) => k + 1);
                          }}
                          className="inline-flex min-h-9 items-center gap-1 rounded border border-red-200 px-2.5 font-semibold"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Thử lại
                        </button>
                      </div>
                    ) : (
                      <audio
                        key={audioKey}
                        controls
                        src={detail.audio_url}
                        onError={() => setAudioFailed(true)}
                        className="mt-2 w-full"
                      />
                    )}
                  </div>
                )}

                {detail.rubric_items.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-[var(--text-primary)]">Chi tiết Rubric</h4>
                    <ul className="mt-2 space-y-2">
                      {detail.rubric_items.map((r, idx) => (
                        <li key={idx} className="rounded-lg border border-[var(--border-default)] p-2.5">
                          <div className="flex justify-between gap-2 font-medium">
                            <span>{r.title || `Tiêu chí ${idx + 1}`}</span>
                            <span className="tabular-nums">
                              {r.score ?? "—"} / {r.max_points ?? "—"}
                            </span>
                          </div>
                          {r.comment && <p className="mt-1 text-xs text-[var(--text-muted)]">{r.comment}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {detail.viva_qa.length > 0 && (
                  <div>
                    <h4 className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <FileText className="h-4 w-4" /> Biên bản Viva cá nhân
                    </h4>
                    <ul className="mt-2 space-y-2">
                      {detail.viva_qa.map((qa) => (
                        <li key={qa.index} className="rounded-lg border border-[var(--border-default)] p-2.5">
                          <p className="font-medium text-[var(--text-primary)]">
                            Câu {qa.index}: {qa.question}
                          </p>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {qa.answer || "Không có câu trả lời."}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {detail.bloom_status !== "NOT_APPLICABLE" && (
                  <div>
                    <h4 className="font-semibold text-[var(--text-primary)]">Kết quả Quiz theo mức Bloom</h4>
                    {detail.bloom_status === "UNAVAILABLE" ? (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Chưa có dữ liệu theo Bloom cho lượt thi này.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {detail.bloom_groups.map((bg) => (
                          <li
                            key={bg.bloom_level}
                            className="flex items-center justify-between rounded-lg bg-[var(--surface-tint)] px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-[var(--text-primary)]">
                              {BLOOM_LABELS[bg.bloom_level] ?? bg.bloom_level} ({bg.question_count} câu)
                            </span>
                            <span className="font-semibold tabular-nums">
                              {decimal.format(bg.earned_points)} / {decimal.format(bg.max_points)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
