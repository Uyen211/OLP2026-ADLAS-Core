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

import { useCallback, useEffect, useState } from "react";
import { gradebookService } from "../../../../../services/gradebookService";
import { ApiError } from "../../../../../services/httpClient";
import { reportingService } from "../../../../../services/reportingService";
import type { CalculationBreakdown, StudentGrade } from "../../../../../types/gradebook";
import type { ExportPreviewResponse, GradeRowPreview } from "../../../../../types/reporting";
import { showToast } from "../../../components/Toast";
import { resolveErrorMessage } from "../../../constants/errorMessages";

export function useGradeReport(courseId: string) {
  const [preview, setPreview] = useState<ExportPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [evidenceDetail, setEvidenceDetail] = useState<{
    student: StudentGrade;
    breakdown: CalculationBreakdown;
  } | null>(null);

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

  const handleOpenStudentEvidence = async (row: GradeRowPreview) => {
    if (!courseId || !row.user_id) return;
    try {
      const breakdown = await gradebookService.breakdown(courseId, row.user_id);
      const studentObj: StudentGrade = {
        user_id: row.user_id,
        full_name: row.full_name,
        user_code: row.user_code,
        email: "",
        cells: {},
        process_score_10: breakdown.process_score_10,
        final_score_10: breakdown.final_score_10,
        category_scores: { attendance: null, assignments: null, final: null, midterm: null },
        total_score_10: breakdown.total_score_10,
        gpa_4: breakdown.gpa_4,
        letter_grade: breakdown.letter_grade,
        hurdle_status: row.hurdle_failed ? "FAILED" : "PASSED",
        is_provisional: breakdown.is_provisional,
        missing_columns_count: breakdown.missing_columns_count,
      };
      setEvidenceDetail({ student: studentObj, breakdown });
    } catch {
      showToast("error", "Không thể tải bằng chứng tính điểm cho sinh viên này.");
    }
  };

  return {
    preview,
    loading,
    errorMessage,
    loadPreview,
    evidenceDetail,
    setEvidenceDetail,
    handleOpenStudentEvidence,
  };
}
