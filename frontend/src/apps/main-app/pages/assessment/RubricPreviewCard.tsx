// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Edit3, Lock, Target } from "lucide-react";
import type {
  MasteryLevelCode,
  MasteryLevelItem,
  RubricResponse,
} from "../../../../types/assessment";
import type { LOResponse } from "../../../../types/course";
import { Badge, Button, Skeleton, type BadgeVariant } from "../../../../components/ui";

export interface RubricPreviewCardProps {
  rubric: RubricResponse | null;
  loading?: boolean;
  learningObjectives?: LOResponse[];
  isInstructor?: boolean;
  editHref?: string;
}

const MASTERY_COLUMNS: Array<{
  code: MasteryLevelCode;
  label: string;
  variant: BadgeVariant;
}> = [
  { code: "EXCELLENT", label: "Xuất sắc", variant: "success" },
  { code: "GOOD", label: "Khá / Giỏi", variant: "info" },
  { code: "PROFICIENT", label: "Đạt chuẩn cơ bản", variant: "warning" },
  { code: "INSUFFICIENT", label: "Chưa đạt", variant: "danger" },
];

function findLevel(
  levels: MasteryLevelItem[],
  code: MasteryLevelCode
): MasteryLevelItem | undefined {
  return levels.find((item) => item.level === code);
}

export const RubricPreviewCard: React.FC<RubricPreviewCardProps> = ({
  rubric,
  loading = false,
  learningObjectives = [],
  isInstructor = false,
  editHref,
}) => {
  const loById = useMemo(() => {
    const map = new Map<string, LOResponse>();
    for (const lo of learningObjectives) {
      map.set(lo.id, lo);
    }
    return map;
  }, [learningObjectives]);

  if (loading) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-6 space-y-3">
        <Skeleton className="h-6 w-56 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-36 w-full rounded-[var(--radius-md)]" />
      </div>
    );
  }

  if (!rubric || !rubric.exists || rubric.criteria.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[var(--color-cobalt)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--color-ink)]">
              Bảng tiêu chí chấm điểm (Rubric)
            </h2>
          </div>
          {isInstructor && editHref && (
            <Link to={editHref}>
              <Button variant="primary" size="sm" leftIcon={<Edit3 className="h-4 w-4" />}>
                Thiết kế Rubric
              </Button>
            </Link>
          )}
        </div>
        <p className="text-sm text-[var(--color-muted-ink)]">
          {isInstructor
            ? "Bài tập này chưa có bảng Rubric. Hãy thiết kế bảng tiêu chí 4 mức độ (tổng 10.0 điểm) để sinh viên nắm rõ yêu cầu đánh giá."
            : "Giảng viên chưa công bố bảng tiêu chí chấm điểm chi tiết cho bài tập này."}
        </p>
      </div>
    );
  }

  return (
    <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ClipboardList className="h-5 w-5 text-[var(--color-cobalt)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--color-ink)]">
              {rubric.title || "Bảng tiêu chí chấm điểm (Rubric)"}
            </h2>
            <Badge variant="neutral">
              <span className="font-mono tabular-nums">v{rubric.version}</span>
            </Badge>
            <Badge variant="info">
              <span className="font-mono tabular-nums">
                Tổng {Number(rubric.total_points).toFixed(1)} điểm
              </span>
            </Badge>
            {rubric.is_frozen && (
              <Badge variant="warning" icon={<Lock className="h-3 w-3" />}>
                Đã đóng băng ({rubric.submission_count} bài nộp)
              </Badge>
            )}
          </div>
          <p className="text-xs text-[var(--color-muted-ink)]">
            Thang đánh giá 4 mức độ năng lực giúp sinh viên đối chiếu tiêu chuẩn chấm điểm trước khi nộp bài
          </p>
        </div>

        {isInstructor && editHref && (
          <Link to={editHref}>
            <Button variant="secondary" size="sm" leftIcon={<Edit3 className="h-4 w-4" />}>
              {rubric.is_frozen ? "Xem chi tiết Rubric" : "Chỉnh sửa Rubric"}
            </Button>
          </Link>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-warm-sand)]/50 text-xs font-semibold text-[var(--color-muted-ink)]">
              <th className="w-[24%] px-5 py-3.5">Tiêu chí đánh giá</th>
              {MASTERY_COLUMNS.map((col) => (
                <th key={col.code} className="w-[19%] px-4 py-3.5">
                  <Badge variant={col.variant}>{col.label}</Badge>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)] text-xs">
            {rubric.criteria.map((criterion, idx) => {
              const linkedLo = criterion.lo_id ? loById.get(criterion.lo_id) : undefined;

              return (
                <tr
                  key={criterion.id}
                  className="align-top transition-colors hover:bg-[var(--color-paper)]/60"
                >
                  <td className="px-5 py-4">
                    <div className="space-y-1.5">
                      <p className="text-sm font-semibold text-[var(--color-ink)]">
                        {idx + 1}. {criterion.title}
                      </p>
                      {criterion.description && (
                        <p className="text-xs leading-relaxed text-[var(--color-muted-ink)]">
                          {criterion.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Badge variant="neutral">
                          <span className="font-mono tabular-nums">
                            {Number(criterion.max_points).toFixed(1)} điểm
                          </span>
                        </Badge>
                        {linkedLo && (
                          <span
                            title={linkedLo.description}
                            className="inline-flex items-center gap-1 rounded-[var(--radius-full)] border border-[var(--color-info-border)] bg-[var(--color-info-bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-cobalt)]"
                          >
                            <Target className="h-3 w-3" />
                            <span>{linkedLo.code}</span>
                          </span>
                        )}
                        {criterion.competency_code && (
                          <span className="rounded-[var(--radius-full)] bg-[var(--color-warm-sand)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-ink)]">
                            {criterion.competency_code}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {MASTERY_COLUMNS.map((col) => {
                    const level = findLevel(criterion.rating_levels, col.code);
                    return (
                      <td key={col.code} className="px-4 py-4">
                        {level ? (
                          <div className="space-y-1">
                            <span className="inline-block font-mono text-xs font-semibold text-[var(--color-ink)] tabular-nums">
                              {Number(level.points).toFixed(1)} điểm
                            </span>
                            <p className="leading-relaxed text-[var(--color-muted-ink)]">
                              {level.description || "Chưa có mô tả chi tiết."}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[var(--color-muted-ink)]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
