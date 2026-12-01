// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { clsx } from "clsx";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  RefreshCw,
  ShieldCheck,
  Table2,
  Target,
  Users,
} from "lucide-react";
import { ApiError } from "../../../../services/httpClient";
import { reportingService } from "../../../../services/reportingService";
import { gradebookService } from "../../../../services/gradebookService";
import type { CalculationBreakdown, StudentGrade } from "../../../../types/gradebook";
import type { BloomLevel } from "../../../../types/course";
import type { ExportFormat, ExportPreviewResponse } from "../../../../types/reporting";
import { Badge, Button, Card } from "../../../../components/ui";
import { BloomBadge } from "../../components/BloomBadge";
import { PillTabs, type PillTabItem } from "../../components/PillTabs";
import { showToast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { GradeExportModal } from "./GradeExportModal";
import { GradeEvidenceDrawer } from "../gradebook/GradeEvidenceDrawer";

type SheetTab = "tt08" | "lo";

function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return Number(value).toFixed(1);
}

const VALID_BLOOM_LEVELS: ReadonlySet<BloomLevel> = new Set([
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
  "EVALUATE",
  "CREATE",
]);

function toBloomLevel(raw: string): BloomLevel {
  const upper = (raw || "").toUpperCase() as BloomLevel;
  return VALID_BLOOM_LEVELS.has(upper) ? upper : "UNDERSTAND";
}

export const GradeReportPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();

  const [preview, setPreview] = useState<ExportPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<SheetTab>("tt08");
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("xlsx");
  const [evidenceDetail, setEvidenceDetail] = useState<{
    student: StudentGrade;
    breakdown: CalculationBreakdown;
  } | null>(null);

  const handleOpenStudentEvidence = async (userCode: string, fullName: string) => {
    if (!courseId) return;
    try {
      const gradebook = await gradebookService.get(courseId);
      const studentObj: StudentGrade = gradebook.students.find(
        (s) => s.user_code === userCode || s.full_name === fullName
      ) || {
        user_id: userCode,
        full_name: fullName,
        user_code: userCode,
        email: `${userCode.toLowerCase()}@student.edu.vn`,
        cells: {},
        process_score_10: null,
        final_score_10: null,
        category_scores: {
          attendance: null,
          assignments: null,
          final: null,
          midterm: null,
        },
        total_score_10: null,
        gpa_4: null,
        letter_grade: null,
        hurdle_status: "PASSED",
        is_provisional: false,
        missing_columns_count: 0,
      };

      const breakdown = await gradebookService.breakdown(courseId, studentObj.user_id);
      setEvidenceDetail({ student: studentObj, breakdown });
    } catch {
      showToast("error", "Không thể tải bằng chứng tính điểm cho sinh viên này.");
    }
  };

  const loadPreview = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await reportingService.getExportPreview(courseId);
      setPreview(data);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? resolveErrorMessage(err.code, err.message)
          : "Không thể tải dữ liệu bảng điểm và báo cáo đào tạo.";
      setErrorMessage(msg);
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const openExportWithFormat = (format: ExportFormat) => {
    setExportFormat(format);
    setExportModalOpen(true);
  };

  const hasLoData = (preview?.lo_rows.length ?? 0) > 0;

  const sheetTabs: PillTabItem<SheetTab>[] = [
    {
      value: "tt08",
      label: "Sheet 1: Diem_Tin_Chi_TT08",
      count: preview?.grade_rows.length ?? 0,
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
    ...(hasLoData
      ? [
          {
            value: "lo" as const,
            label: "Sheet 2: Ho_So_Nang_Luc_LO",
            count: preview?.lo_rows.length ?? 0,
            icon: <Target className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <CourseWorkspaceLayout>
      {loading ? (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="h-10 w-80 rounded-[var(--radius-md)] bg-sky-mist" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="h-24 rounded-[var(--radius-lg)] bg-sky-whisper" />
            <div className="h-24 rounded-[var(--radius-lg)] bg-sky-whisper" />
            <div className="h-24 rounded-[var(--radius-lg)] bg-sky-whisper" />
            <div className="h-24 rounded-[var(--radius-lg)] bg-sky-whisper" />
          </div>
          <div className="h-80 rounded-[var(--radius-lg)] bg-sky-whisper" />
        </div>
      ) : errorMessage || !preview ? (
        <Card
          padding="lg"
          className="space-y-4 rounded-[var(--radius-lg)] border-[var(--border-default)] py-12 text-center"
        >
          <AlertCircle
            className="mx-auto h-10 w-10 text-semantic-danger"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-ink">
              Không thể truy cập Báo cáo Bảng điểm
            </h1>
            <p className="mx-auto max-w-lg text-sm text-ink-secondary">
              {errorMessage || "Chưa có dữ liệu sổ điểm cho lớp học phần này."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Link to={`/courses/${courseId}`}>
              <Button variant="secondary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Quay lại môn học
              </Button>
            </Link>
            <Button
              variant="primary"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void loadPreview()}
            >
              Thử tải lại
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Header & Export Actions */}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                  Kết xuất Bảng điểm &amp; Báo cáo Đào tạo
                </h1>
                <Badge
                  variant={preview.is_locked ? "success" : "warning"}
                  icon={
                    preview.is_locked ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {preview.is_locked
                    ? "SỔ ĐIỂM ĐÃ NIÊM PHONG CHÍNH THỨC"
                    : "SỔ ĐIỂM ĐANG Ở CHẾ ĐỘ DỰ KIẾN (Đóng dấu mờ Watermark)"}
                </Badge>
              </div>
              <p className="text-sm text-ink-secondary">
                Học phần:{" "}
                <span className="font-semibold text-ink">{preview.course_name}</span> (
                <span className="font-mono" translate="no">
                  {preview.course_code}
                </span>{" "}
                · Lớp{" "}
                <span className="font-mono" translate="no">
                  {preview.section_code}
                </span>
                )
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Table2 className="h-4 w-4" />}
                onClick={() => openExportWithFormat("csv")}
              >
                CSV
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<FileText className="h-4 w-4" />}
                onClick={() => openExportWithFormat("pdf")}
              >
                PDF In ấn
              </Button>
              <Button
                variant="primary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => openExportWithFormat("xlsx")}
              >
                Xuất bảng điểm &amp; Xem trước in
              </Button>
            </div>
          </div>

          {/* Compact KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card
              padding="md"
              className="space-y-1 rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="flex items-center justify-between text-ink-secondary">
                <span className="text-xs font-medium">Tổng số sinh viên</span>
                <Users className="h-4 w-4 text-sky-link" aria-hidden="true" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-ink">
                {preview.total_students}
              </p>
            </Card>

            <Card
              padding="md"
              className="space-y-1 rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="flex items-center justify-between text-ink-secondary">
                <span className="text-xs font-medium">Sinh viên thiếu điểm</span>
                <AlertTriangle
                  className={clsx(
                    "h-4 w-4",
                    preview.missing_grade_students_count > 0
                      ? "text-semantic-warning"
                      : "text-semantic-success"
                  )}
                  aria-hidden="true"
                />
              </div>
              <p
                className={clsx(
                  "font-mono tabular-nums text-2xl font-bold",
                  preview.missing_grade_students_count > 0
                    ? "text-semantic-warning"
                    : "text-semantic-success"
                )}
              >
                {preview.missing_grade_students_count}
              </p>
            </Card>

            <Card
              padding="md"
              className="space-y-1 rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="flex items-center justify-between text-ink-secondary">
                <span className="text-xs font-medium">Chuẩn đầu ra (LO)</span>
                <Target className="h-4 w-4 text-sky-link" aria-hidden="true" />
              </div>
              <p className="font-mono tabular-nums text-2xl font-bold text-ink">
                {preview.lo_rows.length}
              </p>
            </Card>

            <Card
              padding="md"
              className="space-y-1 rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="flex items-center justify-between text-ink-secondary">
                <span className="text-xs font-medium">Trạng thái khóa sổ</span>
                {preview.is_locked ? (
                  <ShieldCheck
                    className="h-4 w-4 text-semantic-success"
                    aria-hidden="true"
                  />
                ) : (
                  <Lock className="h-4 w-4 text-semantic-warning" aria-hidden="true" />
                )}
              </div>
              <p className="font-display text-sm font-bold text-ink">
                {preview.is_locked ? "Đã khóa chính thức" : "Bản dự kiến"}
              </p>
              {preview.locked_at && (
                <p className="font-mono tabular-nums text-xs text-ink-secondary">
                  {new Date(preview.locked_at).toLocaleString("vi-VN")}
                </p>
              )}
            </Card>
          </div>

          {/* E-EXP-01 Warning Banner */}
          {!preview.is_locked && preview.missing_grade_students_count > 0 && (
            <div
              role="alert"
              className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-5 py-4 text-semantic-warning"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">
                    E-EXP-01: Hiện còn{" "}
                    <span className="font-mono tabular-nums">
                      {preview.missing_grade_students_count}
                    </span>{" "}
                    sinh viên chưa đủ điểm thành phần
                  </p>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    Khi xuất tệp ở trạng thái chưa khóa sổ, hệ thống sẽ đóng dấu mờ &ldquo;
                    {preview.watermark_text || "BẢNG ĐIỂM DỰ KIẾN - CHƯA KHÓA"}&rdquo; và
                    yêu cầu xác nhận trước khi tải xuống.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 2-Sheet Preview Switcher */}
          <PillTabs items={sheetTabs} value={activeSheet} onChange={setActiveSheet} />

          {activeSheet === "tt08" ? (
            <Card
              padding="none"
              className="overflow-hidden rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-6 py-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink" translate="no">
                    Sheet 1: Diem_Tin_Chi_TT08
                  </h2>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Bảng điểm quy đổi Thang 10 → Điểm chữ → Thang 4 chuẩn TT
                    08/2021/TT-BGDĐT.{" "}
                    <strong className="text-ink">
                      Bấm vào sinh viên để xem chi tiết bằng chứng tính điểm (EBAF).
                    </strong>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-sky-whisper text-xs font-semibold text-ink-secondary">
                      <th className="px-4 py-3 text-center">STT</th>
                      <th className="px-4 py-3">MSSV</th>
                      <th className="px-4 py-3">Họ và tên</th>
                      {preview.group_names.map((group) => (
                        <th key={group} className="px-4 py-3 text-right">
                          {group}
                        </th>
                      ))}
                      <th className="px-4 py-3 text-right">Tổng (10)</th>
                      <th className="px-4 py-3 text-center">Điểm chữ</th>
                      <th className="px-4 py-3 text-right">Thang 4</th>
                      <th className="px-4 py-3">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                    {preview.grade_rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7 + preview.group_names.length}
                          className="px-6 py-10 text-center text-sm text-ink-secondary"
                        >
                          Chưa có sinh viên hoặc dữ liệu điểm trong lớp học phần này.
                        </td>
                      </tr>
                    ) : (
                      preview.grade_rows.map((row, index) => (
                        <tr
                          key={`${row.user_code}-${index}`}
                          onClick={() =>
                            void handleOpenStudentEvidence(row.user_code, row.full_name)
                          }
                          className={clsx(
                            "cursor-pointer transition-colors group",
                            row.hurdle_failed
                              ? "bg-semantic-danger-bg/50 hover:bg-semantic-danger-bg"
                              : row.missing
                              ? "bg-semantic-warning-bg/50 hover:bg-semantic-warning-bg"
                              : "bg-canvas hover:bg-sky-whisper"
                          )}
                          title="Nhấp để xem bằng chứng tính điểm (EBAF)"
                        >
                          <td className="px-4 py-3 text-center font-mono tabular-nums text-xs text-ink-secondary">
                            {index + 1}
                          </td>
                          <td
                            className="px-4 py-3 font-mono text-xs font-semibold text-sky-link group-hover:underline"
                            translate="no"
                          >
                            {row.user_code}
                          </td>
                          <td className="px-4 py-3 text-ink font-medium group-hover:text-sky-link transition-colors">
                            {row.full_name}
                          </td>
                          {preview.group_names.map((group) => (
                            <td
                              key={group}
                              className="px-4 py-3 text-right font-mono tabular-nums text-xs text-ink-secondary"
                            >
                              {formatScore(row.group_scores[group])}
                            </td>
                          ))}
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-sm font-bold text-ink">
                            {formatScore(row.total_score)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={clsx(
                                "inline-flex min-w-[2.2rem] justify-center rounded-pill px-2 py-0.5 font-mono text-xs font-bold",
                                row.letter_grade === "F" || row.hurdle_failed
                                  ? "bg-semantic-danger-bg text-semantic-danger"
                                  : row.letter_grade
                                  ? "bg-sky-ice text-ink"
                                  : "bg-sky-whisper text-ink-muted"
                              )}
                            >
                              {row.letter_grade || "—"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-xs font-semibold text-ink">
                            {formatScore(row.scale4)}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {row.hurdle_failed ? (
                              <Badge variant="danger">Trượt điểm liệt</Badge>
                            ) : row.missing ? (
                              <Badge variant="warning">Thiếu điểm</Badge>
                            ) : (
                              <Badge variant="success">Đủ điểm</Badge>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <Card
              padding="none"
              className="overflow-hidden rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs"
            >
              <div className="border-b border-[var(--border-subtle)] px-6 py-4">
                <h2 className="font-display text-lg font-bold text-ink" translate="no">
                  Sheet 2: Ho_So_Nang_Luc_LO
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Tổng hợp ánh xạ Chuẩn đầu ra (Learning Outcomes) với các tiêu chí Rubric
                  đánh giá phục vụ kiểm định OBE
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-sky-whisper text-xs font-semibold text-ink-secondary">
                      <th className="px-5 py-3">Mã LO</th>
                      <th className="px-5 py-3">Mô tả chuẩn đầu ra</th>
                      <th className="px-5 py-3">Mức Bloom</th>
                      <th className="px-5 py-3">Tiêu chí Rubric gắn kết</th>
                      <th className="px-5 py-3 text-right">Tổng điểm tối đa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                    {preview.lo_rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-6 py-10 text-center text-sm text-ink-secondary"
                        >
                          Chưa có chuẩn đầu ra (LO) nào được cấu hình cho môn học này.
                        </td>
                      </tr>
                    ) : (
                      preview.lo_rows.map((lo) => (
                        <tr
                          key={lo.code}
                          className="bg-canvas hover:bg-sky-whisper transition-colors"
                        >
                          <td
                            className="px-5 py-3.5 font-mono text-xs font-bold text-ink"
                            translate="no"
                          >
                            {lo.code}
                          </td>
                          <td className="px-5 py-3.5 text-sm text-ink">
                            {lo.description}
                          </td>
                          <td className="px-5 py-3.5">
                            <BloomBadge level={toBloomLevel(lo.bloom_level)} />
                          </td>
                          <td className="px-5 py-3.5">
                            {lo.criterion_titles.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {lo.criterion_titles.map((title) => (
                                  <Badge key={title} variant="neutral">
                                    {title}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-ink-muted">
                                Chưa gắn tiêu chí Rubric
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-sm font-bold text-ink">
                            {formatScore(lo.max_points)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <GradeExportModal
            open={exportModalOpen}
            courseId={courseId}
            preview={preview}
            initialFormat={exportFormat}
            onClose={() => setExportModalOpen(false)}
          />

          <GradeEvidenceDrawer
            isOpen={evidenceDetail !== null}
            onClose={() => setEvidenceDetail(null)}
            student={evidenceDetail?.student ?? null}
            breakdown={evidenceDetail?.breakdown ?? null}
            courseId={courseId}
          />
        </div>
      )}
    </CourseWorkspaceLayout>
  );
};
