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

import React from "react";
import { Link, useParams } from "react-router-dom";
import { clsx } from "clsx";
import { AlertCircle, ArrowLeft, CheckCircle2, ClipboardList, Lock, Plus, Save } from "lucide-react";
import { FormField, mmInputClass } from "../../components/FormField";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { RubricCriterionCard } from "./components/RubricCriterionCard";
import { useRubricBuilder } from "./hooks/useRubricBuilder";

export const RubricBuilderPage: React.FC = () => {
  const { courseId = "", assignmentId = "" } = useParams<{ courseId: string; assignmentId: string }>();
  const {
    rubricTitle, setRubricTitle, criteria, assignment, rubricMeta, learningObjectives,
    loading, saving, errorBanner, totalPoints, isTotalExact,
    submissionCount, isFrozen, progressPct, updateCriterion,
    handleAddCriterion, handleRemoveCriterion, handleMoveCriterion,
    handleAutoDistributeLevels, handleSave,
  } = useRubricBuilder(courseId, assignmentId);

  return (
    <TeacherLayout>
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-72 animate-pulse rounded-mm-btn bg-mm-divider" />
          <div className="h-28 animate-pulse rounded-mm-card bg-mm-divider/60" />
          <div className="h-80 animate-pulse rounded-mm-card bg-mm-divider/50" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <Link
                to={`/courses/${courseId}/assignments/${assignmentId}`}
                className="inline-flex items-center gap-1.5 font-mm-ui text-sm font-medium text-mm-text-secondary transition-colors hover:text-mm-heading"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Quay lại chi tiết bài tập</span>
              </Link>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-mm-display text-2xl font-semibold text-mm-heading">
                  Thiết kế Bảng Tiêu chí Chấm Điểm (Rubric)
                </h1>
                {rubricMeta?.exists && (
                  <span className="rounded-full bg-mm-btn-secondary px-3 py-1 font-mm-data text-xs font-medium text-mm-text-secondary">
                    Phiên bản v{rubricMeta.version}
                  </span>
                )}
              </div>
              {assignment && (
                <p className="font-mm-ui text-sm text-mm-text-secondary">
                  Bài tập: <span className="font-medium text-mm-heading">{assignment.title}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isFrozen && (
                <MmButton variant="secondary" onClick={handleAddCriterion} disabled={saving}>
                  <Plus className="h-4 w-4" />
                  <span>Thêm tiêu chí</span>
                </MmButton>
              )}
              <MmButton
                variant="brand"
                loading={saving}
                disabled={isFrozen || !isTotalExact || criteria.length === 0}
                onClick={() => void handleSave()}
              >
                <Save className="h-4 w-4" />
                <span>Lưu bảng Rubric</span>
              </MmButton>
            </div>
          </div>

          {isFrozen && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-mm-card border border-mm-warning/40 bg-mm-warning-bg px-5 py-4 text-mm-warning"
            >
              <Lock className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="space-y-1">
                <p className="font-mm-mid text-sm font-semibold">
                  Bảng Rubric đã khóa (đang áp dụng chấm cho {submissionCount} bài nộp)
                </p>
                <p className="font-mm-ui text-xs">
                  Theo quy tắc nghiệp vụ BR-RUB-02 (E-RUB-02), bảng tiêu chí tự động chuyển sang chế độ chỉ đọc ngay khi có bài nộp đầu tiên nhằm đảm bảo công bằng đánh giá.
                </p>
              </div>
            </div>
          )}

          <MmCard variant="standard" padding="md" className="sticky top-4 z-10 bg-mm-bg">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <ClipboardList className="h-4 w-4 text-mm-blue-hover" />
                  <span className="font-mm-mid text-sm font-medium text-mm-heading">
                    Tổng điểm thời gian thực:
                  </span>
                  <span
                    className={clsx(
                      "font-mm-data text-lg font-semibold",
                      isTotalExact ? "text-mm-success" : "text-mm-danger"
                    )}
                  >
                    {totalPoints.toFixed(1)} / 10.0 điểm
                  </span>
                </div>
                <p className="font-mm-ui text-xs text-mm-text-secondary">
                  {criteria.length} tiêu chí đánh giá · Ma trận chuẩn 4 mức độ năng lực (Xuất sắc, Khá / Giỏi, Đạt chuẩn cơ bản, Chưa đạt)
                </p>
              </div>

              {isTotalExact ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mm-success-bg px-3.5 py-1.5 font-mm-ui text-xs font-medium text-mm-success">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Hợp lệ · Tổng điểm đạt đúng 10.0</span>
                </span>
              ) : (
                <span
                  role="alert"
                  className="inline-flex items-center gap-1.5 rounded-full bg-mm-danger-bg px-3.5 py-1.5 font-mm-ui text-xs font-medium text-mm-danger"
                >
                  <AlertCircle className="h-4 w-4" />
                  <span>
                    E-RUB-01: Tổng điểm phải đúng 10.0 (
                    {totalPoints < 10
                      ? `còn thiếu ${(10 - totalPoints).toFixed(1)} điểm`
                      : `đang dư ${(totalPoints - 10).toFixed(1)} điểm`}
                    )
                  </span>
                </span>
              )}
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-mm-divider">
              <div
                className={clsx(
                  "h-full rounded-full transition-all duration-200",
                  isTotalExact
                    ? "bg-mm-success"
                    : totalPoints > 10
                      ? "bg-mm-danger"
                      : "bg-mm-blue-hover"
                )}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </MmCard>

          {errorBanner && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-4 py-3 text-mm-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="font-mm-ui text-sm">{errorBanner}</span>
            </div>
          )}

          <MmCard variant="standard" padding="md">
            <FormField
              label="Tên bảng tiêu chí đánh giá (Rubric)"
              htmlFor="rubric-title-input"
              required
            >
              <input
                id="rubric-title-input"
                type="text"
                maxLength={200}
                value={rubricTitle}
                disabled={isFrozen}
                readOnly={isFrozen}
                onChange={(e) => setRubricTitle(e.target.value)}
                placeholder="Ví dụ: Bảng Rubric chấm Bài tập giữa kỳ"
                className={clsx(
                  mmInputClass(false),
                  isFrozen && "cursor-not-allowed bg-mm-divider/40 text-mm-text-secondary"
                )}
              />
            </FormField>
          </MmCard>

          <div className="space-y-4">
            {criteria.length === 0 ? (
              <MmCard variant="standard" className="py-12 text-center">
                <p className="font-mm-ui text-sm text-mm-text-secondary">
                  Chưa có tiêu chí đánh giá nào. Hãy thêm tiêu chí để xây dựng bảng Rubric tổng 10.0 điểm.
                </p>
                {!isFrozen && (
                  <MmButton
                    variant="secondary"
                    className="mt-4"
                    onClick={handleAddCriterion}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm tiêu chí đầu tiên</span>
                  </MmButton>
                )}
              </MmCard>
            ) : (
              criteria.map((criterion, index) => (
                <RubricCriterionCard
                  key={criterion._key}
                  criterion={criterion}
                  index={index}
                  totalCount={criteria.length}
                  isFrozen={isFrozen}
                  learningObjectives={learningObjectives}
                  onAutoDistribute={handleAutoDistributeLevels}
                  onMove={handleMoveCriterion}
                  onRemove={handleRemoveCriterion}
                  onUpdate={updateCriterion}
                />
              ))
            )}
          </div>
        </div>
      )}
    </TeacherLayout>
  );
};
