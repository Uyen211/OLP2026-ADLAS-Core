// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BookOpenCheck, LockKeyhole } from "lucide-react";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
import {
  gradebookService,
  type StudentPublishedGradebook,
} from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../../components/ui";

export const MyGradesPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const [data, setData] = useState<StudentPublishedGradebook | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    gradebookService
      .getMyGrades(courseId)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof ApiError
              ? reason.message
              : "Chưa thể tải điểm đã công bố."
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  return (
    <CourseWorkspaceLayout
      activeSegment="gradebook"
      breadcrumbLabel="Bảng điểm của tôi"
    >
      <div className="space-y-6">
        {/* Color-Blocked Editorial Hero + Tonal Layering (VISUAL-COMPOSITION.md §1.5) */}
        <section
          aria-label="Tổng quan bảng điểm học phần"
          className="relative overflow-hidden rounded-[var(--radius-xl)] bg-[var(--color-sky-ice)] border border-[var(--border-sky)] px-6 pt-6 pb-12 sm:px-8 sm:pt-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-5 hidden items-center gap-2 opacity-80 sm:flex"
          >
            <DoodleIcon name="star-medal" size={22} className="text-[var(--color-cerulean)]" />
            <RoughDoodle variant="star" size={38} className="text-[var(--color-solar)]" />
          </div>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--color-solar)]">
                  <DoodleIcon name="star-medal" size={14} />
                </span>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Bảng điểm học phần
                </p>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
                {data?.course_name ?? "Bảng điểm của tôi"}
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] max-w-[64ch]">
                Bạn chỉ xem được điểm của bản thân sau khi giảng viên công bố từng cột điểm.
              </p>
            </div>
            {data?.is_locked && (
              <Badge
                variant="sunshine"
                icon={<LockKeyhole className="w-3.5 h-3.5" />}
                className="shrink-0 sm:mr-20"
              >
                Sổ điểm đã niêm phong chính thức.
              </Badge>
            )}
          </div>
        </section>

        {error && <ErrorState message={error} />}

        {loading ? (
          <div className="-mt-6 relative z-10 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-6 shadow-[var(--shadow-xs)]">
            <LoadingState label="Đang tải điểm đã công bố…" rows={3} />
          </div>
        ) : (
          data && (
            <>
              {/* Overlapping Summary Card (-mt-6) on Pure White L3 Surface */}
              <section
                aria-label="Điểm tổng kết học phần"
                className="-mt-6 relative z-10 mx-2 sm:mx-4 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-5 sm:p-6 shadow-[var(--shadow-sm)] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-solar-text)]">
                      Tổng kết học phần
                    </p>
                    <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                      Điểm tổng kết học phần
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Chỉ hiển thị khi tất cả cột điểm thành phần đã được công bố và hoàn tất.
                    </p>
                  </div>
                  <div className="flex items-baseline gap-3 rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)]/65 px-5 py-3 text-right">
                    <div>
                      <strong className="block font-mono text-3xl font-bold tabular-nums text-[var(--ink-primary)]">
                        {data.final_grade_visible && data.total_score_10 !== null
                          ? data.total_score_10.toFixed(1)
                          : "—"}
                      </strong>
                      <span className="mt-0.5 inline-block text-xs font-semibold text-[var(--ink-secondary)]">
                        {data.final_grade_visible
                          ? data.letter_grade ?? "Đã tính"
                          : "Chưa công bố"}
                      </span>
                    </div>
                  </div>
                </div>
                {data.columns.length > 0 && (() => {
                  const scoredCount = data.columns.filter((c) => c.official_score !== null).length;
                  const pct = Math.round((scoredCount / data.columns.length) * 100);
                  return (
                    <div className="border-t border-[var(--border-subtle)] pt-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--ink-secondary)]">
                          Tiến độ công bố cột điểm
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                          {scoredCount} / {data.columns.length} cột ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--color-sky-mist)]">
                        <div
                          className="h-full rounded-[var(--radius-pill)] bg-[var(--color-cerulean)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}
              </section>

              {data.message && (
                <div
                  role="status"
                  className="rounded-[var(--radius-md)] border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-4 py-3 text-sm text-[var(--status-info)]"
                >
                  {data.message}
                </div>
              )}

              {/* Clean Tabular Grade Breakdown (Rule 5: Strict Zero-Doodle Zone) */}
              <section
                aria-label="Điểm thành phần đã công bố"
                className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] shadow-[var(--shadow-xs)] overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)]">
                  <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
                    Điểm thành phần đã công bố
                  </h2>
                  <span className="font-mono text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                    {data.columns.length} cột điểm
                  </span>
                </div>
                {data.columns.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<BookOpenCheck className="w-6 h-6 text-[var(--color-sky-link)]" />}
                      title="Chưa có điểm nào được công bố"
                      description="Các điểm đang được chấm hoặc ẩn (Muted) sẽ xuất hiện tại đây sau khi giảng viên công bố."
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[var(--border-default)] bg-[var(--color-sky-whisper)] text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                          <th className="px-5 py-3">Nhóm điểm</th>
                          <th className="px-5 py-3">Thành phần &amp; Nhận xét</th>
                          <th className="px-5 py-3 text-right">Điểm số</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                        {data.columns.map((column) => (
                          <tr
                            key={column.column_id}
                            className="align-top transition-colors hover:bg-[var(--color-sky-whisper)]"
                          >
                            <td className="px-5 py-4 whitespace-nowrap">
                              <span className="inline-flex rounded-[var(--radius-pill)] border border-[var(--border-sky)] bg-[var(--color-sky-mist)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                                {column.group_name}
                              </span>
                            </td>
                            <td className="px-5 py-4 min-w-[240px]">
                              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                                {column.title}
                              </h3>
                              {column.instructor_feedback && (
                                <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] p-3 text-xs leading-relaxed text-[var(--ink-primary)]">
                                  {column.instructor_feedback}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <strong className="font-mono text-base font-bold tabular-nums text-[var(--ink-primary)]">
                                {column.official_score === null
                                  ? "—"
                                  : `${column.official_score.toFixed(1)} / ${column.max_points.toFixed(1)}`}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )
        )}
      </div>
    </CourseWorkspaceLayout>
  );
};
