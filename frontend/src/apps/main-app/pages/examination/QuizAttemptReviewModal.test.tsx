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

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { examinationService } from "../../../../services/examinationService";
import { QuizAttemptReviewModal } from "./QuizAttemptReviewModal";
import type { AttemptReviewSummaryResponse, QuizSummaryResponse } from "../../../../types/examination";

vi.mock("../../../../services/examinationService", () => ({
  examinationService: {
    listQuizAttempts: vi.fn(),
    forceStopAttempt: vi.fn(),
  },
}));
vi.mock("../../components/Toast", () => ({ showToast: vi.fn() }));

const quiz = { id: "quiz-1", title: "Midterm" } as QuizSummaryResponse;
const activeAttempt = {
  id: "attempt-1", quiz_id: "quiz-1", user_id: "student-1", student_name: "Student One",
  student_email: "student@example.test", attempt_number: 1, strike_count: 0, is_flagged: false,
  status: "IN_PROGRESS", started_at: "2026-11-30T09:00:00Z", violation_logs: [], activity_timeline: [],
} as AttemptReviewSummaryResponse;

describe("QuizAttemptReviewModal force stop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(examinationService.listQuizAttempts).mockResolvedValue([activeAttempt]);
    vi.mocked(examinationService.forceStopAttempt).mockResolvedValue({
      submission_id: activeAttempt.id, status: "FORCE_STOPPED", submitted_at: "2026-11-30T09:01:00Z",
      auto_score: 4, final_score: 4,
    });
  });

  it("requires a reason and asks the API to stop only the selected live attempt", async () => {
    render(<MemoryRouter><QuizAttemptReviewModal open quiz={quiz} onClose={() => undefined} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Dừng phiên thi" }));
    const stopButton = screen.getByRole("button", { name: "Dừng phiên và chấm lần lưu cuối" });
    expect(stopButton).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Lý do dừng/), {
      target: { value: "Giảng viên dừng phiên theo quy chế phòng thi." },
    });
    fireEvent.click(stopButton);

    await waitFor(() => expect(examinationService.forceStopAttempt).toHaveBeenCalledWith(
      activeAttempt.id, "Giảng viên dừng phiên theo quy chế phòng thi.",
    ));
    await waitFor(() => expect(examinationService.listQuizAttempts).toHaveBeenCalledTimes(2));
  });
});
