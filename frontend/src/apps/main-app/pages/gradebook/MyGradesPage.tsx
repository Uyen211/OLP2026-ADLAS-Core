// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BookOpenCheck, LockKeyhole } from "lucide-react";
import { formatFixedScore } from "../../../../core/utils/numberFormat";
import {
  gradebookService,
  type StudentPublishedGradebook,
} from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { PageHeader } from "../../../../components/layouts";
import {
  Badge,
  Card,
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
          description="Theo dõi trực tiếp các cột điểm thành phần và điểm tổng kết học phần của bạn."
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
                  className="rounded-[12px] border border-[rgba(3,105,161,0.28)] bg-[#F0F9FF] p-4 text-sm text-[#0C4A6E]"
                >
                  {data.message}
                </div>
              )}

              <Card variant="elevated" className="flex flex-wrap items-center justify-between gap-4 border-[#BAE6FD]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Điểm tổng kết học phần
                  </h2>
                  <p className="text-xs text-[#475569] mt-1">
                    Chỉ hiển thị khi tất cả cột điểm thành phần đã có điểm và hoàn tất.
                  </p>
                </div>
                <div className="text-right">
                  <strong className="block font-numeric text-3xl font-bold tabular-nums text-[#0284C7]">
                    {data.final_grade_visible && data.total_score_10 !== null
                      ? formatFixedScore(data.total_score_10, 1)
                      : "—"}
                  </strong>
                  <span className="text-xs font-semibold text-[#475569]">
                    {data.final_grade_visible
                      ? data.is_provisional
                        ? "Tạm tính"
                        : data.letter_grade ?? "Đã tính"
                      : "Chưa công bố"}
                  </span>
                </div>
              </Card>

              {data.category_summaries && data.category_summaries.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {data.category_summaries.map((cat) => (
                    <Card key={cat.category_key} className="space-y-1">
                      <p className="text-xs font-semibold text-[#4A5F75]">
                        {cat.label} ({cat.weight_percent}%)
                      </p>
                      <p className="font-display text-2xl font-bold tabular-nums text-[#0F2236]">
                        {cat.score_10 != null ? formatFixedScore(cat.score_10, 1) : "—"}
                      </p>
                    </Card>
                  ))}
                </div>
              )}

              <Card padding="none" className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[rgba(15,34,54,0.1)] bg-[#EAF6FA]">
                  <h2 className="font-display text-base font-bold text-[#0F2236]">
                    Điểm thành phần đã công bố
                  </h2>
                </div>
                {data.columns.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<BookOpenCheck className="w-6 h-6 text-[#2A6E94]" />}
                      title="Chưa có dữ liệu điểm"
                      description="Các cột điểm thành phần sẽ hiển thị tại đây ngay khi có kết quả chấm hoặc đồng bộ."
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-[rgba(15,34,54,0.08)]">
                    {data.columns.map((column) => (
                      <article
                        key={column.column_id}
                        className="grid gap-3 p-5 sm:grid-cols-[1fr_auto] sm:items-center hover:bg-[#F5FBFD]/60 transition-colors"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#2A6E94]">
                            {column.group_name}
                          </p>
                          <h3 className="mt-0.5 text-sm font-bold text-[#0F2236]">
                            {column.title}
                          </h3>
                          {column.instructor_feedback && (
                            <p className="mt-2 whitespace-pre-wrap rounded-[10px] bg-[#F5FBFD] border border-[rgba(127,187,221,0.4)] p-3 text-xs leading-relaxed text-[#2B4257]">
                              {column.instructor_feedback}
                            </p>
                          )}
                        </div>
                        <strong className="font-mono text-lg font-bold tabular-nums text-[#0F2236]">
                          {column.official_score === null
                            ? "—"
                            : `${formatFixedScore(column.official_score, 1)} / ${formatFixedScore(column.max_points, 1)}`}
                        </strong>
                      </article>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )
        )}
      </div>
    </CourseWorkspaceLayout>
  );
};
