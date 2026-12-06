// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import type { CellStatus, MissedQuestion, SourceFilter } from "../../../../../services/heatmapService";

export const STATUS_STYLE: Record<CellStatus, string> = {
  NO_DATA: "bg-slate-100 text-slate-500 border-slate-200",
  MASTERED: "bg-emerald-50 text-emerald-800 border-emerald-300",
  CAUTION: "bg-amber-50 text-amber-800 border-amber-300",
  BLIND_SPOT: "bg-rose-50 text-rose-800 border-rose-400",
};

export const STATUS_LABEL: Record<CellStatus, string> = {
  NO_DATA: "Chưa có dữ liệu",
  MASTERED: "Nắm vững",
  CAUTION: "Cần lưu ý",
  BLIND_SPOT: "Chưa nắm vững (cần ôn lại)",
};

export const SOURCE_OPTIONS: { value: SourceFilter; label: string; hint: string }[] = [
  {
    value: "ALL",
    label: "Tất cả nguồn",
    hint: "Tổng hợp cả bài kiểm tra trắc nghiệm và phiên hỏi đáp Gia sư AI (Socratic).",
  },
  {
    value: "ASSESSMENT",
    label: "Chỉ Trắc nghiệm",
    hint: "Chỉ tính kết quả từ các bài kiểm tra và điểm dừng trắc nghiệm.",
  },
  {
    value: "SOCRATIC",
    label: "Chỉ Hỏi đáp Gia sư AI (Socratic)",
    hint: "Chỉ tính mức độ hiểu bài qua các phiên đối thoại gợi mở (Socratic) giữa sinh viên và Gia sư AI khi đọc học liệu.",
  },
];

export function QuestionResults({ questions }: { questions: MissedQuestion[] }) {
  return (
    <ul className="mt-2 space-y-2">
      {questions.map((question, index) => (
        <li key={index} className="rounded-lg border border-slate-200 p-2.5 text-xs">
          <div className="font-semibold text-slate-800">{question.question_text}</div>
          <div className="mt-1 text-rose-700">Tỷ lệ sai {question.wrong_rate}%</div>
          {Object.entries(question.distractor_rates).map(([option, rate]) => (
            <div key={option}>
              Đáp án nhiễu {option} · {rate}%
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
