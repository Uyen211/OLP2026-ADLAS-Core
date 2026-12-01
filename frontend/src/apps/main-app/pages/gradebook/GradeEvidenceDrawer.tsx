// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldCheck,
  X,
} from "lucide-react";
import type { CalculationBreakdown, StudentGrade } from "../../../../types/gradebook";
import { Badge, Button } from "../../../../components/ui";

interface GradeEvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentGrade | null;
  breakdown: CalculationBreakdown | null;
  courseId: string;
}

export const GradeEvidenceDrawer: React.FC<GradeEvidenceDrawerProps> = ({
  isOpen,
  onClose,
  student,
  breakdown,
  courseId,
}) => {
  if (!isOpen || !student || !breakdown) return null;

  const scoreText = (val: number | null | undefined) =>
    val == null ? "—" : val.toFixed(1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={student.full_name}
      className="fixed inset-0 z-drawer overflow-hidden bg-navy/40 backdrop-blur-[2px] flex justify-end transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-canvas h-full shadow-lg flex flex-col justify-between overflow-y-auto scroll-contain">
        {/* Header */}
        <div className="p-6 border-b border-[var(--border-sky)] flex items-start justify-between bg-sky-whisper">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-[var(--radius-sm)] bg-sky-mist text-sky-link">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-ink-solar uppercase tracking-wider">
                Hồ Sơ Minh Chứng Đánh Giá (EBAF)
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-ink mt-1.5">
              {student.full_name}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              MSSV:{" "}
              <strong className="font-mono text-ink" translate="no">
                {student.user_code || "—"}
              </strong>{" "}
              &middot; Email: {student.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ minh chứng"
            className="p-1.5 rounded-[var(--radius-sm)] text-ink-secondary hover:text-ink hover:bg-sky-mist transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Summary Score Card */}
          <div className="p-4 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-canvas shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-ink-secondary font-medium">
                Điểm tổng kết khóa học
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono tabular-nums text-3xl font-bold text-ink">
                  {scoreText(breakdown.total_score_10)}
                </span>
                <span className="font-mono text-sm font-semibold text-ink-muted">
                  / 10
                </span>
                <Badge variant="sunshine" className="ml-1">
                  {breakdown.letter_grade || "Chưa xếp loại"}
                </Badge>
              </div>
            </div>
            <div className="text-right">
              <Badge
                variant={breakdown.is_provisional ? "warning" : "success"}
                icon={
                  breakdown.is_provisional ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )
                }
              >
                {breakdown.is_provisional
                  ? `Tạm tính (còn ${breakdown.missing_columns_count} cột)`
                  : "Đã chốt minh chứng"}
              </Badge>
              {breakdown.input_digest_sha256 && (
                <div
                  className="text-xs text-ink-muted mt-1.5 font-mono truncate max-w-[220px]"
                  title={breakdown.input_digest_sha256}
                  translate="no"
                >
                  SHA256: {breakdown.input_digest_sha256.slice(0, 16)}…
                </div>
              )}
            </div>
          </div>

          {/* 4 Pillar Breakdown */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-sm text-ink">
              1. Phân bổ điểm 4 Danh mục (Categories)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {breakdown.categories.map((c) => (
                <div
                  key={c.category_key}
                  className="p-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper space-y-1"
                >
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-ink capitalize">
                      {c.category_key === "assignments"
                        ? "Bài tập & Đồ án"
                        : c.category_key === "attendance"
                        ? "Chuyên cần"
                        : c.category_key === "midterm"
                        ? "Giữa kỳ"
                        : "Cuối kỳ"}
                    </span>
                    <span className="text-ink-secondary font-mono tabular-nums">
                      {c.weight_percent}%
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <strong className="font-mono tabular-nums text-base text-ink">
                      {scoreText(c.score_10)}{" "}
                      <span className="text-xs font-normal text-ink-secondary">/ 10</span>
                    </strong>
                    <span className="font-mono tabular-nums text-xs font-medium text-ink-secondary">
                      +{c.contribution_to_total.toFixed(2)}đ
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Group and Submission Evidence Details */}
          <div className="space-y-4">
            <h3 className="font-display font-bold text-sm text-ink">
              2. Chuỗi Bằng Chứng Từng Đầu Điểm (Audited Grade Evidence)
            </h3>

            {breakdown.groups.map((group) => (
              <div
                key={group.group_id}
                className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                  <div>
                    <h4 className="font-display font-bold text-xs text-ink">
                      {group.group_name}
                    </h4>
                    <span className="font-mono tabular-nums text-xs text-ink-secondary">
                      Trọng số: {group.weight_percent}% &middot; Đóng góp: +
                      {group.contribution_to_total.toFixed(2)}đ
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-ink-solar">
                    {scoreText(group.score_10)} / 10
                  </span>
                </div>

                <div className="space-y-2.5">
                  {group.columns.map((col) => (
                    <div
                      key={col.column_id}
                      className="p-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <strong className="text-ink text-xs block">{col.title}</strong>
                          <span className="font-mono tabular-nums text-xs text-ink-secondary">
                            Loại: {col.item_type} &middot; Thang: {col.max_points}đ
                            &middot; Tỷ trọng: {col.effective_weight_percent.toFixed(1)}%
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono tabular-nums text-xs font-bold text-ink">
                            {col.raw_score == null
                              ? "—"
                              : `${col.raw_score} / ${col.max_points}`}
                          </span>
                          <span className="block font-mono tabular-nums text-xs text-ink-secondary">
                            Chuẩn hóa: {scoreText(col.normalized_score_10)}/10
                          </span>
                        </div>
                      </div>

                      {/* Evidence Trail details */}
                      <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                        {col.submission_id && (
                          <Link
                            to={`/courses/${courseId}/assignments/${col.item_id}/speedgrader?submissionId=${col.submission_id}`}
                            className="inline-flex items-center gap-1 font-semibold text-sky-link hover:text-ink hover:underline transition-colors"
                          >
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            <span>Mở bài nộp SpeedGrader</span>
                          </Link>
                        )}
                        {col.graded_at && (
                          <span className="flex items-center gap-1 font-mono tabular-nums text-ink-secondary text-xs">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Chấm: {new Date(col.graded_at).toLocaleString("vi-VN")}
                          </span>
                        )}
                        {col.instructor_feedback && (
                          <p className="w-full mt-1 p-2.5 rounded-[var(--radius-sm)] bg-canvas border border-[var(--border-subtle)] text-xs text-ink italic">
                            &ldquo;{col.instructor_feedback}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-sky-whisper flex justify-end">
          <Button variant="navy" size="sm" onClick={onClose}>
            Đóng hồ sơ minh chứng
          </Button>
        </div>
      </div>
    </div>
  );
};
