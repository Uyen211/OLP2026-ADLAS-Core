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
import { AlertCircle } from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import { gradebookService } from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import type { GradebookPageData } from "../../../../types/gradebook";
import { getGroupRemainingInfo } from "../assessment/hooks/gradeGroupWeightUtils";
import type {
  GradeReleasePolicy,
  LateEntryPolicy,
  QuizDetailResponse,
  QuizSummaryResponse,
  SecurityMode,
} from "../../../../types/examination";
import { FormField, mmInputClass } from "../../components/FormField";
import { MmButton } from "../../components/MmButton";
import { SlideOverDrawer } from "../../../../components/ui/Drawer";
import { showToast } from "../../components/Toast";
import { QuizPasscodeSection } from "./components/QuizPasscodeSection";
import {
  fromLocalDateTimeInput,
  GRADE_RELEASE_LABELS,
  SECURITY_MODE_LABELS,
  toLocalDateTimeInput,
} from "./examHelpers";

export interface QuizSecuritySettingsModalProps {
  open: boolean;
  quiz: QuizSummaryResponse | null;
  onClose: () => void;
  onUpdated: (updated: QuizDetailResponse) => void;
}

export const QuizSecuritySettingsModal: React.FC<QuizSecuritySettingsModalProps> = ({ open, quiz, onClose, onUpdated }) => {
  const [title, setTitle] = useState("");
  const [timeLimitMins, setTimeLimitMins] = useState(45);
  const [availableFrom, setAvailableFrom] = useState("");
  const [availableUntil, setAvailableUntil] = useState("");
  const [lateEntryMinutes, setLateEntryMinutes] = useState(0);
  const [lateEntryPolicy, setLateEntryPolicy] = useState<LateEntryPolicy>("SHRINK_TO_CLOSE");
  const [passcode, setPasscode] = useState("");
  const [removePasscode, setRemovePasscode] = useState(false);
  const [securityMode, setSecurityMode] = useState<SecurityMode>("CONTROLLED");
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [gradeReleasePolicy, setGradeReleasePolicy] = useState<GradeReleasePolicy>("AFTER_CLOSE");
  const [strictModeEnabled, setStrictModeEnabled] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [gradeCategory, setGradeCategory] = useState<"assignments" | "midterm" | "final" | "practice">("midterm");
  const [weightPercent, setWeightPercent] = useState("");
  const [gradebookGroups, setGradebookGroups] = useState<GradebookPageData["groups"]>([]);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !quiz) return;
    setTitle(quiz.title);
    setTimeLimitMins(quiz.time_limit_mins);
    setAvailableFrom(toLocalDateTimeInput(quiz.available_from));
    setAvailableUntil(toLocalDateTimeInput(quiz.available_until));
    setLateEntryMinutes(quiz.late_entry_minutes);
    setLateEntryPolicy(quiz.late_entry_policy);
    setPasscode(quiz.passcode ?? "");
    setRemovePasscode(false);
    setSecurityMode(quiz.security_mode);
    setMaxAttempts(quiz.max_attempts);
    setGradeReleasePolicy(quiz.grade_release_policy);
    setStrictModeEnabled(quiz.strict_mode_enabled);
    setShuffleQuestions(quiz.shuffle_questions);
    setShuffleOptions(quiz.shuffle_options);
    setGradeCategory((quiz.grade_category as "assignments" | "midterm" | "final" | "practice") || (quiz.grade_group_id ? "midterm" : "practice"));
    setWeightPercent(quiz.weight_percent != null ? String(quiz.weight_percent) : "");
    setBannerError(null);
    gradebookService
      .get(quiz.course_id)
      .then((gb) => setGradebookGroups(gb.groups || []))
      .catch(() => setGradebookGroups([]));
  }, [open, quiz]);

  const handleRegeneratePasscode = async () => {
    if (!quiz) return;
    setRegenerating(true);
    try {
      const res = await examinationService.regeneratePasscode(quiz.id);
      setPasscode(res.passcode);
      setRemovePasscode(false);
      const detail = await examinationService.getQuizDetail(quiz.id);
      onUpdated(detail);
      showToast("success", `Đã đổi mật khẩu phòng thi khẩn cấp thành: ${res.passcode}`);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể đổi mật khẩu phòng thi khẩn cấp.");
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyPasscode = async () => {
    if (!passcode.trim()) return;
    try {
      await navigator.clipboard.writeText(passcode.trim());
      showToast("success", "Đã sao chép mật khẩu phòng thi.");
    } catch {
      showToast("error", "Trình duyệt không cho phép sao chép tự động.");
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!quiz) return;
    setBannerError(null);

    const fromDate = new Date(availableFrom);
    const untilDate = new Date(availableUntil);
    const diffMins = (untilDate.getTime() - fromDate.getTime()) / 60000;
    if (Number.isNaN(diffMins) || diffMins < timeLimitMins) {
      setBannerError(
        "Khung giờ mở đề thi phải lớn hơn hoặc bằng thời lượng làm bài quy định (E-SEC-01)."
      );
      return;
    }

    const cleanedPasscode = passcode.trim().toUpperCase();
    if (!removePasscode && cleanedPasscode && !/^[A-Z0-9]{6}$/.test(cleanedPasscode)) {
      setBannerError(
        `Mật khẩu phòng thi không hợp lệ: yêu cầu đúng 6 chữ cái không dấu hoặc chữ số (A–Z, 0–9), không khoảng trắng/ký tự đặc biệt (hiện có ${cleanedPasscode.length} ký tự).`
      );
      return;
    }

    const catMap = { assignments: "ASSIGNMENT", midterm: "MIDTERM", final: "FINAL" } as const;
    const selectedGroupInfo =
      gradeCategory !== "practice"
        ? getGroupRemainingInfo(gradebookGroups, catMap[gradeCategory], new Set([quiz.id]))
        : null;
    const requestedWeight = weightPercent.trim() !== "" ? Number(weightPercent) : 0;
    if (gradeCategory !== "practice" && selectedGroupInfo && requestedWeight > selectedGroupInfo.remaining + 0.001) {
      setBannerError(
        `Trọng số (${requestedWeight}%) vượt quá phần còn trống của nhóm "${selectedGroupInfo.groupName}" (còn trống ${selectedGroupInfo.remaining}%).`
      );
      return;
    }

    setLoading(true);
    try {
      const updated = await examinationService.updateQuizSettings(quiz.id, {
        title: title.trim() || quiz.title,
        time_limit_mins: timeLimitMins,
        available_from: fromLocalDateTimeInput(availableFrom),
        available_until: fromLocalDateTimeInput(availableUntil),
        late_entry_minutes: lateEntryMinutes,
        late_entry_policy: lateEntryPolicy,
        passcode: passcode.trim() || null,
        remove_passcode: removePasscode,
        security_mode: securityMode,
        max_attempts: securityMode === "PRACTICE" ? maxAttempts : 1,
        grade_release_policy: gradeReleasePolicy,
        strict_mode_enabled: strictModeEnabled,
        shuffle_questions: shuffleQuestions,
        shuffle_options: shuffleOptions,
        grade_category: gradeCategory,
        is_graded: gradeCategory !== "practice",
        weight_percent: gradeCategory !== "practice" && weightPercent.trim() !== "" ? Number(weightPercent) : null,
      });

      showToast("success", "Đã lưu cấu hình phòng thi và an ninh.");
      onUpdated(updated);
      onClose();
    } catch (err) {
      setBannerError(
        err instanceof ApiError
          ? err.message
          : "Không thể cập nhật cấu hình phòng thi."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={open}
      title="Cấu hình phòng thi & An ninh"
      subtitle={quiz ? quiz.title : undefined}
      width="lg"
      onClose={onClose}
      footer={
        <>
          <MmButton variant="secondary" onClick={onClose} disabled={loading}>
            Hủy bỏ
          </MmButton>
          <MmButton
            type="submit"
            form="quiz-settings-form"
            variant="brand"
            loading={loading}
          >
            Lưu cấu hình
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

      <form
        id="quiz-settings-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        <FormField label="Tên kỳ thi" htmlFor="set-title" required>
          <input
            id="set-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={mmInputClass(false)}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Thời lượng (phút)" htmlFor="set-duration" required>
            <input id="set-duration" type="number" min={1} max={600} value={timeLimitMins} onChange={(e) => setTimeLimitMins(Number(e.target.value))} className={mmInputClass(false)} />
          </FormField>
          <FormField label="Mở đề từ" htmlFor="set-from" required>
            <input id="set-from" type="datetime-local" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} className={mmInputClass(false)} />
          </FormField>
          <FormField label="Đóng đề lúc" htmlFor="set-until" required>
            <input id="set-until" type="datetime-local" value={availableUntil} onChange={(e) => setAvailableUntil(e.target.value)} className={mmInputClass(false)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Thời gian cho phép vào muộn (phút)" htmlFor="set-late-entry" helper="Số phút bổ sung sau giờ đóng để bắt đầu lượt thi; tối đa 120 phút.">
            <input id="set-late-entry" type="number" min={0} max={120} value={lateEntryMinutes} onChange={(e)=>setLateEntryMinutes(Number(e.target.value))} className={mmInputClass(false)} />
          </FormField>
          <FormField label="Thời điểm kết thúc lượt vào muộn" htmlFor="set-late-policy" required>
            <select id="set-late-policy" value={lateEntryPolicy} onChange={(e)=>setLateEntryPolicy(e.target.value as LateEntryPolicy)} className={mmInputClass(false)}>
              <option value="SHRINK_TO_CLOSE">Co tới giờ đóng + phút cho phép</option>
              <option value="FULL_DURATION">Cấp đủ thời lượng làm bài</option>
            </select>
          </FormField>
        </div>

        <QuizPasscodeSection
          hasPasscode={Boolean(quiz?.has_passcode)} passcode={passcode} setPasscode={setPasscode}
          removePasscode={removePasscode} setRemovePasscode={setRemovePasscode} regenerating={regenerating}
          onCopy={() => void handleCopyPasscode()} onRegenerate={() => void handleRegeneratePasscode()}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Số lượt làm bài tối đa" htmlFor="set-attempts">
            <input id="set-attempts" type="number" min={1} max={100} disabled={securityMode !== "PRACTICE"} value={securityMode === "PRACTICE" ? maxAttempts : 1} onChange={(e) => setMaxAttempts(Number(e.target.value))} className={mmInputClass(false)} />
          </FormField>
          <FormField label="Tính vào loại điểm" htmlFor="set-grade-cat">
            <select id="set-grade-cat" value={gradeCategory} onChange={(e) => setGradeCategory(e.target.value as "assignments" | "midterm" | "final" | "practice")} className={mmInputClass(false)}>
              <option value="assignments">Điểm bài tập</option>
              <option value="midterm">Điểm giữa kỳ</option>
              <option value="final">Điểm cuối kỳ</option>
              <option value="practice">Không tính điểm (Luyện tập)</option>
            </select>
          </FormField>
          <FormField
            label="Trọng số (%) trong nhóm điểm"
            htmlFor="set-weight-pct"
            helper={
              gradeCategory !== "practice" && quiz
                ? (() => {
                    const catMap = { assignments: "ASSIGNMENT", midterm: "MIDTERM", final: "FINAL" } as const;
                    const info = getGroupRemainingInfo(gradebookGroups, catMap[gradeCategory], new Set([quiz.id]));
                    return info ? `Nhóm ${info.groupName}: đã dùng ${info.usedByOthers}% · còn trống ${info.remaining}%.` : undefined;
                  })()
                : undefined
            }
          >
            <input
              id="set-weight-pct"
              type="number"
              min={0}
              max={100}
              step="1"
              disabled={gradeCategory === "practice"}
              value={gradeCategory === "practice" ? "0" : weightPercent}
              onChange={(e) => setWeightPercent(e.target.value)}
              placeholder="Để trống để chia đều"
              className={mmInputClass(false)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Chế độ giám sát" htmlFor="set-sec" required>
            <select
              id="set-sec"
              value={securityMode}
              onChange={(e) => {
                const mode = e.target.value as SecurityMode;
                setSecurityMode(mode);
                if (mode !== "PRACTICE") setMaxAttempts(1);
              }}
              className={mmInputClass(false)}
            >
              {(Object.keys(SECURITY_MODE_LABELS) as SecurityMode[]).map((mode) => (
                <option key={mode} value={mode}>
                  {SECURITY_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Chính sách công bố điểm" htmlFor="set-policy" required>
            <select
              id="set-policy"
              value={gradeReleasePolicy}
              onChange={(e) =>
                setGradeReleasePolicy(e.target.value as GradeReleasePolicy)
              }
              className={mmInputClass(false)}
            >
              {(Object.keys(GRADE_RELEASE_LABELS) as GradeReleasePolicy[]).map(
                (policy) => (
                  <option key={policy} value={policy}>
                    {GRADE_RELEASE_LABELS[policy]}
                  </option>
                )
              )}
            </select>
          </FormField>
        </div>

        <div className="flex flex-wrap gap-5 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 font-mm-ui text-sm text-mm-heading">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="h-4 w-4 accent-mm-blue-hover"
            />
            <span>Xáo trộn câu hỏi</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 font-mm-ui text-sm text-mm-heading">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="h-4 w-4 accent-mm-blue-hover"
            />
            <span>Xáo trộn đáp án</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 font-mm-ui text-sm text-mm-heading">
            <input
              type="checkbox"
              checked={strictModeEnabled}
              onChange={(e) => setStrictModeEnabled(e.target.checked)}
              className="h-4 w-4 accent-mm-blue-hover"
            />
            <span>Bật giám sát nghiêm ngặt 3 cảnh báo</span>
          </label>
        </div>
      </form>
    </SlideOverDrawer>
  );
};
