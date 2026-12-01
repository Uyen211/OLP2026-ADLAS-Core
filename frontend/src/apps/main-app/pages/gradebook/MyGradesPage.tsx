// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BookOpenCheck, LockKeyhole } from "lucide-react";
import {
  gradebookService,
  type StudentPublishedGradebook,
} from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { PageHeader } from "../../../../components/layouts";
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
        <PageHeader
          title={data?.course_name ?? "Bảng điểm của tôi"}
          description="Bạn chỉ xem được điểm của bản thân sau khi giảng viên công bố từng cột điểm."
          badge={
            data?.is_locked ? (
              <Badge variant="warning" icon={<LockKeyhole className="w-3.5 h-3.5" />}>
                Sổ điểm đã niêm phong chính thức.
              </Badge>
            ) : undefined
          }
        />

        {error && <ErrorState message={error} />}

        {loading ? (
          <LoadingState label="Đang tải điểm đã công bố…" rows={3} />
        ) : (
          data && (
            <>
              {data.message && (
                <div
                  role="status"
                  className="rounded-[var(--radius-md)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] p-4 text-sm text-[var(--color-cobalt)]"
                >
                  {data.message}
                </div>
              )}

              <section className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-warm-sand)]/55 p-6">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-coral-text)]">
                    Tổng kết học phần
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[var(--color-ink)]">
                    Điểm tổng kết học phần
                  </h2>
                  <p className="text-xs text-[var(--color-muted-ink)] mt-1">
                    Chỉ hiển thị khi tất cả cột điểm thành phần đã được công bố và hoàn tất.
                  </p>
                </div>
                <div className="text-right">
                  <strong className="block font-mono text-3xl font-bold tabular-nums text-[var(--color-ink)]">
                    {data.final_grade_visible && data.total_score_10 !== null
                      ? data.total_score_10.toFixed(1)
                      : "—"}
                  </strong>
                  <span className="text-xs font-semibold text-[var(--color-muted-ink)]">
                    {data.final_grade_visible
                      ? data.letter_grade ?? "Đã tính"
                      : "Chưa công bố"}
                  </span>
                </div>
              </section>

              <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--color-border)] bg-[var(--color-warm-sand)]/40">
                  <h2 className="font-display text-base font-semibold text-[var(--color-ink)]">
                    Điểm thành phần đã công bố
                  </h2>
                </div>
                {data.columns.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<BookOpenCheck className="w-6 h-6 text-[var(--color-cobalt)]" />}
                      title="Chưa có điểm nào được công bố"
                      description="Các điểm đang được chấm hoặc ẩn (Muted) sẽ xuất hiện tại đây sau khi giảng viên công bố."
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {data.columns.map((column) => (
                      <article
                        key={column.column_id}
                        className="grid gap-3 p-5 sm:grid-cols-[1fr_auto] sm:items-center hover:bg-[var(--color-paper)]/60 transition-colors"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[var(--color-cobalt)]">
                            {column.group_name}
                          </p>
                          <h3 className="mt-0.5 text-sm font-semibold text-[var(--color-ink)]">
                            {column.title}
                          </h3>
                          {column.instructor_feedback && (
                            <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-sm)] bg-[var(--color-paper)] border border-[var(--color-border)] p-3 text-xs leading-relaxed text-[var(--color-ink)]">
                              {column.instructor_feedback}
                            </p>
                          )}
                        </div>
                        <strong className="font-mono text-lg font-bold tabular-nums text-[var(--color-ink)]">
                          {column.official_score === null
                            ? "—"
                            : `${column.official_score.toFixed(1)} / ${column.max_points.toFixed(1)}`}
                        </strong>
                      </article>
                    ))}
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
