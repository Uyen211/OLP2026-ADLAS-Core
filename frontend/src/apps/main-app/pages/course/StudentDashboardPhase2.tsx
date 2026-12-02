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

import { useCallback, useEffect, useRef, useState } from "react";
import { Award, BellOff, Compass, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { httpRequest } from "../../../../services/httpClient";
import {
  GradeDetailSheet,
  type GradeDetail,
  type GradeSummaryItem,
} from "./components/dashboard/GradeDetailSheet";
import {
  RadarSvgChart,
  type RadarAxisItem,
  type RadarSummary,
} from "./components/dashboard/RadarSvgChart";

export type { GradeSummaryItem, RadarAxisItem, RadarSummary };

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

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
        `"${item.title}": Bài tập này hiện đang trong quá trình chấm điểm và đối soát. Điểm số chính thức sẽ hiển thị sau khi Giảng viên công bố.`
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
          Hiển thị điểm thành phần và nhận xét chi tiết từ Giảng viên.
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
          Tổng hợp từ kết quả đánh giá và minh chứng học tập trong môn.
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
                    ? "Trục này chưa có dữ liệu minh chứng được ghi nhận."
                    : `Mức đạt hiện tại: ${decimal.format(activeAxis.score)}% từ ${activeAxis.evidence_count} hoạt động đã ghi nhận.`}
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

      {selectedColumn && (
        <GradeDetailSheet
          selectedColumn={selectedColumn}
          detail={detail}
          detailLoading={detailLoading}
          detailError={detailError}
          audioFailed={audioFailed}
          audioKey={audioKey}
          closeBtnRef={closeBtnRef}
          onClose={closeSheet}
          onRetryAudio={() => {
            setAudioFailed(false);
            setAudioKey((k) => k + 1);
          }}
          onAudioError={() => setAudioFailed(true)}
        />
      )}
    </div>
  );
}
