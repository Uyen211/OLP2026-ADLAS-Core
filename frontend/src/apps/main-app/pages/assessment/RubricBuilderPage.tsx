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

import React from "react";
import { clsx } from "clsx";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, ClipboardList, Lock, Plus, Save } from "lucide-react";
import { FrostedPageHeader } from "../../../../components/layouts";
import {
  Badge,
  Button,
  CometProgressBar,
  GlassSurfaceCard,
  LoadingState,
} from "../../../../components/ui";
import { FormField, mmInputClass } from "../../components/FormField";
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
        <LoadingState label="Đang tải bảng tiêu chí Rubric…" rows={5} />
      ) : (
        <div className="space-y-6">
          <FrostedPageHeader
            title="Thiết kế bảng tiêu chí chấm điểm (Rubric)"
            description={assignment ? `Bài tập: ${assignment.title}` : undefined}
            meta={
              <Link
                to={`/courses/${courseId}/assignments/${assignmentId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại chi tiết bài tập</span>
              </Link>
            }
            badge={
              rubricMeta?.exists ? (
                <Badge variant="primary" className="font-mono">
                  Phiên bản v{rubricMeta.version}
                </Badge>
              ) : undefined
            }
            actions={
              <>
                {!isFrozen && (
                  <Button
                    variant="secondary"
                    onClick={handleAddCriterion}
                    disabled={saving}
                    leftIcon={<Plus className="h-4 w-4 text-[#0284C7]" />}
                  >
                    Thêm tiêu chí
                  </Button>
                )}
                <Button
                  variant="primary"
                  loading={saving}
                  disabled={isFrozen || !isTotalExact || criteria.length === 0}
                  onClick={() => void handleSave()}
                  leftIcon={<Save className="h-4 w-4" />}
                >
                  Lưu bảng Rubric
                </Button>
              </>
            }
          />

          {isFrozen && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-[16px] border border-[#FDE68A] bg-[#FFFBEB]/92 backdrop-blur-md px-5 py-4 text-[#78500F]"
            >
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#B47B1E]" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#926114]">
                  Bảng Rubric đã khóa (đang áp dụng chấm cho {submissionCount} bài nộp)
                </p>
                <p className="text-xs">
                  Theo quy tắc nghiệp vụ BR-RUB-02 (E-RUB-02), bảng tiêu chí tự động chuyển sang chế độ chỉ đọc ngay khi có bài nộp đầu tiên nhằm đảm bảo công bằng đánh giá.
                </p>
              </div>
            </div>
          )}

          <GlassSurfaceCard variant="elevated" padding="md" className="sticky top-[74px] z-20 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <ClipboardList className="h-4 w-4 text-[#0284C7]" />
                  <span className="text-sm font-semibold text-[#0F172A]">
                    Tổng điểm thời gian thực:
                  </span>
                  <span
                    className={`font-numeric text-lg font-bold tabular-nums ${
                      isTotalExact ? "text-[#2E7D5B]" : "text-[#C83246]"
                    }`}
                  >
                    {totalPoints.toFixed(1)} / 10.0 điểm
                  </span>
                </div>
                <p className="text-xs text-[#64748B]">
                  {criteria.length} tiêu chí đánh giá · Ma trận chuẩn 4 mức độ năng lực
                </p>
              </div>

              {isTotalExact ? (
                <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                  Hợp lệ · Tổng điểm đạt đúng 10.0
                </Badge>
              ) : (
                <Badge variant="danger" icon={<AlertCircle className="h-3.5 w-3.5" />}>
                  E-RUB-01: Phải đúng 10.0 (
                  {totalPoints < 10
                    ? `thiếu ${(10 - totalPoints).toFixed(1)}`
                    : `dư ${(totalPoints - 10).toFixed(1)}`}
                  )
                </Badge>
              )}
            </div>

            <CometProgressBar
              value={progressPct}
              tone={isTotalExact ? "success" : totalPoints > 10 ? "danger" : "primary"}
              size="md"
            />
          </GlassSurfaceCard>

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
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={handleAddCriterion}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm tiêu chí đầu tiên</span>
                  </Button>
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
