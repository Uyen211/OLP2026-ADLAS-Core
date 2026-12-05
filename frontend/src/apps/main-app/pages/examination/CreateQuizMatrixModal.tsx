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

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { gradebookService } from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import type { GradebookPageData } from "../../../../types/gradebook";
import type { LOResponse } from "../../../../types/course";
import { getGroupRemainingInfo } from "../assessment/hooks/gradeGroupWeightUtils";
import type {
  GradeReleasePolicy,
  LateEntryPolicy,
  QuestionBankResponse,
  QuestionResponse,
  QuizDetailResponse,
  SecurityMode,
} from "../../../../types/examination";
import { FormField, mmInputClass } from "../../components/FormField";
import { MmButton } from "../../components/MmButton";
import { SlideOverDrawer } from "../../../../components/ui/Drawer";
import { showToast } from "../../components/Toast";
import {
  fromLocalDateTimeInput,
  toLocalDateTimeInput,
} from "./examHelpers";
import { MatrixDrawRulesStep, type MatrixRowDraft } from "./components/MatrixDrawRulesStep";
import { QuizBasicSettingsStep } from "./components/QuizBasicSettingsStep";
import { QuizGradeLinkStep } from "./components/QuizGradeLinkStep";

export interface CreateQuizMatrixModalProps {
  open: boolean;
  courseId: string;
  banks: QuestionBankResponse[];
  questions: QuestionResponse[];
  learningObjectives: LOResponse[];
  onClose: () => void;
  onCreated: (quiz: QuizDetailResponse) => void;
}

export const CreateQuizMatrixModal: React.FC<CreateQuizMatrixModalProps> = ({
  open,
  courseId,
  banks,
  questions,
  learningObjectives,
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState("");
  const [timeLimitMins, setTimeLimitMins] = useState(45);
  const [availableFrom, setAvailableFrom] = useState("");
  const [availableUntil, setAvailableUntil] = useState("");
  const [lateEntryMinutes, setLateEntryMinutes] = useState(0);
  const [lateEntryPolicy, setLateEntryPolicy] = useState<LateEntryPolicy>("SHRINK_TO_CLOSE");
  const [securityMode, setSecurityMode] = useState<SecurityMode>("CONTROLLED");
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [gradeReleasePolicy, setGradeReleasePolicy] =
    useState<GradeReleasePolicy>("AFTER_CLOSE");
  const [passcode, setPasscode] = useState("");
  const [strictModeEnabled, setStrictModeEnabled] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [gradeCategory, setGradeCategory] = useState<"assignments" | "midterm" | "final" | "NONE">("midterm");
  const [weightPercent, setWeightPercent] = useState(100);
  const [gradebookGroups, setGradebookGroups] = useState<GradebookPageData["groups"]>([]);
  const [rows, setRows] = useState<MatrixRowDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    setTitle("");
    setTimeLimitMins(45);
    setAvailableFrom(toLocalDateTimeInput(now.toISOString()));
    setAvailableUntil(toLocalDateTimeInput(twoHoursLater.toISOString()));
    setSecurityMode("CONTROLLED");
    setMaxAttempts(1);
    setGradeReleasePolicy("AFTER_CLOSE");
    setPasscode("");
    setLateEntryMinutes(0);
    setLateEntryPolicy("SHRINK_TO_CLOSE");
    setStrictModeEnabled(true);
    setShuffleQuestions(true);
    setShuffleOptions(true);
    setGradeCategory("midterm");
    setWeightPercent(100);
    if (courseId) {
      gradebookService
        .get(courseId)
        .then((gb) => {
          setGradebookGroups(gb.groups || []);
          const info = getGroupRemainingInfo(gb.groups || [], "MIDTERM");
          if (info) setWeightPercent(info.remaining);
        })
        .catch(() => setGradebookGroups([]));
    }
    setRows([
      {
        id: "row-1",
        bank_id: banks[0]?.id ?? "",
        bloom_level: "",
        lo_id: "",
        count: 5,
      },
    ]);
    setBannerError(null);
  }, [open, banks]);

  const countAvailableForRow = (row: MatrixRowDraft): number => {
    if (!row.bank_id) return 0;
    return questions.filter((q) => {
      if (!q.is_active) return false;
      if (q.bank_id !== row.bank_id) return false;
      if (row.bloom_level && q.bloom_level !== row.bloom_level) return false;
      if (row.lo_id && q.lo_id !== row.lo_id) return false;
      return true;
    }).length;
  };

  const selectedGroupInfo = useMemo(() => {
    if (gradeCategory === "NONE") return null;
    const catMap = { assignments: "ASSIGNMENT", midterm: "MIDTERM", final: "FINAL" } as const;
    return getGroupRemainingInfo(gradebookGroups, catMap[gradeCategory]);
  }, [gradeCategory, gradebookGroups]);

  const totalQuestions = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.count) || 0), 0),
    [rows]
  );

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length}`,
        bank_id: banks[0]?.id ?? "",
        bloom_level: "",
        lo_id: "",
        count: 5,
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBannerError(null);

    if (title.trim().length < 3) {
      setBannerError("Tên kỳ thi phải có ít nhất 3 ký tự.");
      return;
    }

    const fromDate = new Date(availableFrom);
    const untilDate = new Date(availableUntil);
    const diffMins = (untilDate.getTime() - fromDate.getTime()) / 60000;
    if (Number.isNaN(diffMins) || diffMins < timeLimitMins) {
      setBannerError(
        "Khung giờ mở đề thi phải lớn hơn hoặc bằng thời lượng làm bài quy định (E-SEC-01)."
      );
      return;
    }

    if (rows.some((r) => !r.bank_id || r.count < 1)) {
      setBannerError("Vui lòng chọn danh mục và nhập số câu hợp lệ cho từng dòng ma trận.");
      return;
    }

    const cleanedPasscode = passcode.trim().toUpperCase();
    if (cleanedPasscode && !/^[A-Z0-9]{6}$/.test(cleanedPasscode)) {
      setBannerError(
        `Mật khẩu phòng thi không hợp lệ: yêu cầu đúng 6 chữ cái không dấu hoặc chữ số (A–Z, 0–9), không khoảng trắng/ký tự đặc biệt (hiện có ${cleanedPasscode.length} ký tự).`
      );
      return;
    }

    if (gradeCategory !== "NONE" && selectedGroupInfo && weightPercent > selectedGroupInfo.remaining + 0.001) {
      setBannerError(
        `Trọng số bài thi (${weightPercent}%) vượt quá phần còn trống của nhóm "${selectedGroupInfo.groupName}" (còn trống ${selectedGroupInfo.remaining}%).`
      );
      return;
    }

    setLoading(true);
    try {
      const created = await examinationService.createQuiz(courseId, {
        title: title.trim(),
        time_limit_mins: timeLimitMins,
        available_from: fromLocalDateTimeInput(availableFrom),
        available_until: fromLocalDateTimeInput(availableUntil),
        late_entry_minutes: lateEntryMinutes,
        late_entry_policy: lateEntryPolicy,
        passcode: passcode.trim() || null,
        grade_release_policy: gradeReleasePolicy,
        security_mode: securityMode,
        strict_mode_enabled: strictModeEnabled,
        max_attempts: securityMode === "PRACTICE" ? maxAttempts : 1,
        shuffle_questions: shuffleQuestions,
        shuffle_options: shuffleOptions,
        snapshot_mode: true,
        grade_group_id: null,
        grade_category: gradeCategory === "NONE" ? "practice" : gradeCategory,
        weight_percent: gradeCategory === "NONE" ? 0 : weightPercent,
        is_graded: gradeCategory !== "NONE",
        matrix_config: rows.map((r) => ({
          bank_id: r.bank_id,
          bloom_level: r.bloom_level || null,
          lo_id: r.lo_id || null,
          count: Number(r.count),
        })),
        question_ids: [],
      });

      showToast(
        "success",
        `Đã tạo đề thi Snapshot "${created.title}" với ${created.question_count} câu hỏi.`
      );
      onCreated(created);
      onClose();
    } catch (err) {
      setBannerError(
        err instanceof ApiError
          ? err.message
          : "Không thể tạo đề thi theo ma trận. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={open}
      title="Tạo đề thi theo Ma trận bốc đề Snapshot"
      subtitle="Hệ thống sẽ đóng băng bản chụp câu hỏi bất biến ngay khi tạo đề (BR-EXAM-01)"
      width="xl"
      onClose={onClose}
      footer={
        <>
          <MmButton variant="secondary" onClick={onClose} disabled={loading}>
            Hủy bỏ
          </MmButton>
          <MmButton type="submit" form="create-quiz-form" variant="brand" loading={loading}>
            Tạo đề thi ({totalQuestions} câu)
          </MmButton>
        </>
      }
    >
      {bannerError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-mm-panel border border-mm-danger/30 bg-mm-danger-bg px-3.5 py-2.5 text-mm-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-mm-ui text-sm">{bannerError}</span>
        </div>
      )}

      <form id="create-quiz-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField label="Tên kỳ thi / Bài kiểm tra" htmlFor="quiz-title" required>
          <input
            id="quiz-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Kiểm tra giữa kỳ - Cấu trúc dữ liệu và Giải thuật"
            className={mmInputClass(false)}
          />
        </FormField>

        <QuizGradeLinkStep
          gradeCategory={gradeCategory}
          setGradeCategory={(next) => {
            setGradeCategory(next);
            if (next !== "NONE") {
              const catMap = { assignments: "ASSIGNMENT", midterm: "MIDTERM", final: "FINAL" } as const;
              const info = getGroupRemainingInfo(gradebookGroups, catMap[next]);
              if (info) setWeightPercent(info.remaining);
            }
          }}
          weightPercent={weightPercent}
          setWeightPercent={setWeightPercent}
          remainingPercent={selectedGroupInfo?.remaining ?? null}
          usedPercent={selectedGroupInfo?.usedByOthers ?? null}
        />

        <QuizBasicSettingsStep
          timeLimitMins={timeLimitMins} setTimeLimitMins={setTimeLimitMins}
          availableFrom={availableFrom} setAvailableFrom={setAvailableFrom}
          availableUntil={availableUntil} setAvailableUntil={setAvailableUntil}
          lateEntryMinutes={lateEntryMinutes} setLateEntryMinutes={setLateEntryMinutes}
          lateEntryPolicy={lateEntryPolicy} setLateEntryPolicy={setLateEntryPolicy}
          securityMode={securityMode}
          onChangeSecurityMode={(mode) => { setSecurityMode(mode); if (mode !== "PRACTICE") setMaxAttempts(1); }}
          gradeReleasePolicy={gradeReleasePolicy} setGradeReleasePolicy={setGradeReleasePolicy}
          passcode={passcode} setPasscode={setPasscode}
          maxAttempts={maxAttempts} setMaxAttempts={setMaxAttempts}
          shuffleQuestions={shuffleQuestions} setShuffleQuestions={setShuffleQuestions}
          shuffleOptions={shuffleOptions} setShuffleOptions={setShuffleOptions}
          strictModeEnabled={strictModeEnabled} setStrictModeEnabled={setStrictModeEnabled}
        />

        <MatrixDrawRulesStep
          rows={rows}
          setRows={setRows}
          banks={banks}
          learningObjectives={learningObjectives}
          totalQuestions={totalQuestions}
          countAvailableForRow={countAvailableForRow}
          onAddRow={handleAddRow}
          onRemoveRow={handleRemoveRow}
        />
      </form>
    </SlideOverDrawer>
  );
};
