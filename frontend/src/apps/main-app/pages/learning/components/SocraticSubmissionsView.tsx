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

import type { SocraticExercise, SocraticSubmissionPage } from "../../../../../types/learning";
import { MmButton } from "../../../components/MmButton";

const assessmentLabel = {
  demonstrated: "Đã thể hiện",
  partial: "Thể hiện một phần",
  not_demonstrated: "Chưa thể hiện",
};

interface SocraticSubmissionsViewProps {
  exercise: SocraticExercise;
  submissions: SocraticSubmissionPage | null;
  busy: boolean;
  onBack: () => void;
  onLoadMore: (cursor: string) => void;
}

export function SocraticSubmissionsView({
  exercise,
  submissions,
  busy,
  onBack,
  onLoadMore,
}: SocraticSubmissionsViewProps) {
  return (
    <div className="space-y-3">
      <MmButton size="sm" variant="secondary" disabled={busy} onClick={onBack}>
        Quay lại câu hỏi
      </MmButton>
      {busy && (
        <p role="status" className="text-slate-600">
          Đang tải bài nộp…
        </p>
      )}
      {submissions && (
        <>
          <p className="font-medium text-slate-900">
            {submissions.active_submissions}/{submissions.active_students} sinh viên đang ghi danh
            đã nộp.
            {submissions.total_submissions !== submissions.active_submissions && (
              <> Tổng cộng {submissions.total_submissions} bài trong hồ sơ.</>
            )}
          </p>
          {submissions.items.length === 0 && <p className="text-slate-600">Chưa có bài nộp.</p>}
          {submissions.items.map((submission) => (
            <article
              key={submission.session_id}
              className="space-y-2 rounded-lg border border-slate-200 p-3"
            >
              <h4 className="font-bold text-slate-900">
                {submission.full_name ||
                  (submission.user_id ? "Sinh viên đã rời lớp" : "Tài khoản đã xóa")}
              </h4>
              {submission.turns.map((turn) => (
                <div key={turn.id} className="space-y-1 border-t border-slate-200 pt-2">
                  <p className="font-medium text-slate-800">
                    {turn.turn_index === 1 ? "Bài nộp đầu tiên" : "Bài bổ sung"}
                  </p>
                  <time dateTime={turn.submitted_at} className="text-xs text-slate-600">
                    {new Date(turn.submitted_at).toLocaleString("vi-VN")}
                  </time>
                  <p className="whitespace-pre-wrap break-words">{turn.student_message}</p>
                  {turn.response_text && (
                    <p className="whitespace-pre-wrap break-words text-indigo-800">
                      {turn.response_text}
                    </p>
                  )}
                  {!turn.criterion_observations?.length && (
                    <p className="text-xs text-slate-600">Chưa có đánh giá theo tiêu chí.</p>
                  )}
                  {turn.criterion_observations?.map((obs) => (
                    <div key={obs.criterion_id} className="break-words text-xs text-slate-700">
                      <p>
                        {exercise.criteria?.find((c) => c.id === obs.criterion_id)?.label ??
                          obs.criterion_id}{" "}
                        · {assessmentLabel[obs.status]}
                      </p>
                      {obs.quote && (
                        <blockquote className="whitespace-pre-wrap border-l-2 border-slate-300 pl-2">
                          {obs.quote}
                        </blockquote>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </article>
          ))}
          {submissions.next_cursor && (
            <MmButton
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => onLoadMore(submissions.next_cursor!)}
            >
              Xem thêm bài nộp
            </MmButton>
          )}
        </>
      )}
    </div>
  );
}
