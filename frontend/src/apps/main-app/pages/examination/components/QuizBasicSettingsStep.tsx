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
import type { GradeReleasePolicy, LateEntryPolicy, SecurityMode } from "../../../../../types/examination";
import { FormField, mmInputClass } from "../../../components/FormField";
import { GRADE_RELEASE_LABELS, SECURITY_MODE_LABELS } from "../examHelpers";

export const QuizBasicSettingsStep: React.FC<{
  timeLimitMins: number;
  setTimeLimitMins: (v: number) => void;
  availableFrom: string;
  setAvailableFrom: (v: string) => void;
  availableUntil: string;
  setAvailableUntil: (v: string) => void;
  lateEntryMinutes: number;
  setLateEntryMinutes: (v: number) => void;
  lateEntryPolicy: LateEntryPolicy;
  setLateEntryPolicy: (v: LateEntryPolicy) => void;
  securityMode: SecurityMode;
  onChangeSecurityMode: (v: SecurityMode) => void;
  gradeReleasePolicy: GradeReleasePolicy;
  setGradeReleasePolicy: (v: GradeReleasePolicy) => void;
  passcode: string;
  setPasscode: (v: string) => void;
  maxAttempts: number;
  setMaxAttempts: (v: number) => void;
  shuffleQuestions: boolean;
  setShuffleQuestions: (v: boolean) => void;
  shuffleOptions: boolean;
  setShuffleOptions: (v: boolean) => void;
  strictModeEnabled: boolean;
  setStrictModeEnabled: (v: boolean) => void;
}> = ({
  timeLimitMins, setTimeLimitMins, availableFrom, setAvailableFrom, availableUntil, setAvailableUntil,
  lateEntryMinutes, setLateEntryMinutes, lateEntryPolicy, setLateEntryPolicy,
  securityMode, onChangeSecurityMode, gradeReleasePolicy, setGradeReleasePolicy,
  passcode, setPasscode, maxAttempts, setMaxAttempts, shuffleQuestions, setShuffleQuestions,
  shuffleOptions, setShuffleOptions, strictModeEnabled, setStrictModeEnabled,
}) => (
  <>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <FormField label="Thời lượng làm bài (phút)" htmlFor="quiz-duration" required>
        <input id="quiz-duration" type="number" min={1} max={600} value={timeLimitMins} onChange={(e) => setTimeLimitMins(Number(e.target.value))} className={mmInputClass(false)} />
      </FormField>
      <FormField label="Thời điểm mở đề" htmlFor="quiz-from" required>
        <input id="quiz-from" type="datetime-local" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} className={mmInputClass(false)} />
      </FormField>
      <FormField label="Thời điểm đóng đề" htmlFor="quiz-until" required>
        <input id="quiz-until" type="datetime-local" value={availableUntil} onChange={(e) => setAvailableUntil(e.target.value)} className={mmInputClass(false)} />
      </FormField>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Thời gian cho phép vào muộn (phút)" htmlFor="quiz-late-entry" helper="Số phút bổ sung sau giờ đóng để bắt đầu lượt thi; tối đa 120 phút.">
        <input id="quiz-late-entry" type="number" min={0} max={120} value={lateEntryMinutes} onChange={(e) => setLateEntryMinutes(Number(e.target.value))} className={mmInputClass(false)} />
      </FormField>
      <FormField label="Thời điểm kết thúc lượt vào muộn" htmlFor="quiz-late-policy" required>
        <select id="quiz-late-policy" value={lateEntryPolicy} onChange={(e) => setLateEntryPolicy(e.target.value as LateEntryPolicy)} className={mmInputClass(false)}>
          <option value="SHRINK_TO_CLOSE">Co tới giờ đóng + phút cho phép</option>
          <option value="FULL_DURATION">Cấp đủ thời lượng làm bài</option>
        </select>
      </FormField>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Chế độ giám sát an ninh" htmlFor="quiz-sec-mode" required>
        <select id="quiz-sec-mode" value={securityMode} onChange={(e) => onChangeSecurityMode(e.target.value as SecurityMode)} className={mmInputClass(false)}>
          {(Object.keys(SECURITY_MODE_LABELS) as SecurityMode[]).map((mode) => (
            <option key={mode} value={mode}>{SECURITY_MODE_LABELS[mode]}</option>
          ))}
        </select>
      </FormField>
      <FormField label="Chính sách công bố điểm" htmlFor="quiz-release" required>
        <select id="quiz-release" value={gradeReleasePolicy} onChange={(e) => setGradeReleasePolicy(e.target.value as GradeReleasePolicy)} className={mmInputClass(false)}>
          {(Object.keys(GRADE_RELEASE_LABELS) as GradeReleasePolicy[]).map((policy) => (
            <option key={policy} value={policy}>{GRADE_RELEASE_LABELS[policy]}</option>
          ))}
        </select>
      </FormField>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <FormField
        label="Mật khẩu phòng thi (Passcode)"
        htmlFor="quiz-passcode"
        helper="Để trống nếu không đặt. Nếu đặt: bắt buộc đúng 6 ký tự chữ không dấu hoặc số (A-Z, 0-9, vd: LAB026)."
      >
        <input
          id="quiz-passcode"
          type="text"
          maxLength={6}
          value={passcode}
          onChange={(e) => setPasscode(e.target.value.toUpperCase())}
          placeholder="vd: LAB026 (6 ký tự A-Z, 0-9)"
          className={`${mmInputClass(false)} font-mm-mono uppercase`}
        />
      </FormField>
      <FormField label="Số lượt làm bài tối đa" htmlFor="quiz-attempts" helper={securityMode === "PRACTICE" ? "Chế độ luyện tập cho phép nhiều lượt" : "Chế độ thi chính thức khóa 1 lượt"}>
        <input id="quiz-attempts" type="number" min={1} max={100} disabled={securityMode !== "PRACTICE"} value={securityMode === "PRACTICE" ? maxAttempts : 1} onChange={(e) => setMaxAttempts(Number(e.target.value))} className={mmInputClass(false)} />
      </FormField>
    </div>

    <div className="flex flex-wrap gap-5 rounded-mm-panel border border-mm-border bg-mm-divider/30 px-4 py-3">
      <label className="inline-flex cursor-pointer items-center gap-2 font-mm-ui text-sm text-mm-heading">
        <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} className="h-4 w-4 accent-mm-blue-hover" />
        <span>Xáo trộn thứ tự câu hỏi</span>
      </label>
      <label className="inline-flex cursor-pointer items-center gap-2 font-mm-ui text-sm text-mm-heading">
        <input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)} className="h-4 w-4 accent-mm-blue-hover" />
        <span>Xáo trộn thứ tự đáp án A-B-C-D</span>
      </label>
      <label className="inline-flex cursor-pointer items-center gap-2 font-mm-ui text-sm text-mm-heading">
        <input type="checkbox" checked={strictModeEnabled} onChange={(e) => setStrictModeEnabled(e.target.checked)} className="h-4 w-4 accent-mm-blue-hover" />
        <span>Bật giám sát nghiêm ngặt (mặc định bật, tối đa 3 cảnh báo)</span>
      </label>
    </div>
  </>
);
