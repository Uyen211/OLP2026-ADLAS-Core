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
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SpeedGraderPage } from "./SpeedGraderPage";

const { listAssignmentSubmissions, getRubric, getSubmissionReview, listSubmissionArtifacts, getSubmissionArtifactFile, getPublicationStatus } = vi.hoisted(() => ({
  listAssignmentSubmissions: vi.fn(),
  getRubric: vi.fn(),
  getSubmissionReview: vi.fn(),
  listSubmissionArtifacts: vi.fn(),
  getSubmissionArtifactFile: vi.fn(),
  getPublicationStatus: vi.fn(),
}));

vi.mock("../../../../services/assessmentService", () => ({
  assessmentService: {
    listAssignmentSubmissions,
    getRubric,
    getSubmissionReview,
    listSubmissionArtifacts,
    getSubmissionArtifactFile,
    getSubmissionArtifactDownloadUrl: vi.fn(),
    gradeSubmission: vi.fn(),
  },
}));
vi.mock("../../../../services/gradebookService", () => ({ gradebookService: { getPublicationStatus } }));
vi.mock("./AIRubricProposalPanel", () => ({ AIRubricProposalPanel: () => <div data-testid="ai-rubric-proposal" /> }));

const submission = {
  id: "sub-1", assignment_id: "assignment-1", user_id: "student-1", student_name: "Test Student",
  student_email: "student@example.test", version: 1, self_contribution_pct: 100,
  submitted_at: "2026-11-29T10:00:00Z", is_late: false, late_penalty_applied: 0,
  status: "SUBMITTED", has_ai_digest: false, violation_count: 0, teacher_score: null,
};
const detail = {
  submission_id: "sub-1", assignment_id: "assignment-1", assignment_title: "Project",
  max_points: 10, course_id: "course-1", student_id: "student-1", student_name: "Test Student",
  student_email: "student@example.test", version: 1, ai_disclosure_data: { tools_used: [], usage_description: "No AI tools were used." },
  self_contribution_pct: 100, is_pledge_signed: true, submitted_at: "2026-11-29T10:00:00Z",
  is_late: false, late_penalty_applied: 0, status: "SUBMITTED", total_questions: 0,
  questions: [], answers: {}, violation_logs: [],
};

function renderPage() {
  return render(<MemoryRouter initialEntries={["/courses/course-1/assignments/assignment-1/speedgrader"]}>
    <Routes><Route path="/courses/:courseId/assignments/:assignmentId/speedgrader" element={<SpeedGraderPage />} /></Routes>
  </MemoryRouter>);
}

describe("SpeedGrader two-pane layout", () => {
  beforeEach(() => {
    localStorage.clear();
    listAssignmentSubmissions.mockReset().mockResolvedValue([submission]);
    getRubric.mockReset().mockResolvedValue({ exists: false, criteria: [], version: 1 });
    getSubmissionReview.mockReset().mockResolvedValue(detail);
    listSubmissionArtifacts.mockReset().mockResolvedValue([{
      id: "artifact-1", artifact_type: "GIT_SNAPSHOT", original_name: "GitHub repository",
      source_url: "https://github.com/example/project", github_commit_sha: "abcdef0123456789",
      scan_status: "NOT_APPLICABLE", paths: [{ path: "src/main.py", size_bytes: 20, type: "file" }], can_preview: false,
    }]);
    getSubmissionArtifactFile.mockReset();
    getPublicationStatus.mockReset().mockResolvedValue({ is_locked: false });
  });

  it("shows GitHub as a link without a file tree and provides two independent collapsible panes", async () => {
    renderPage();

    expect(await screen.findByRole("link", { name: /Mở liên kết/ })).toHaveAttribute("href", "https://github.com/example/project");
    expect(screen.queryByText("src/main.py")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tải gốc" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Minh chứng & Viva" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Chấm điểm" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Thu gọn cột bài nộp" }));
    expect(screen.getByRole("button", { name: "Mở rộng cột bài nộp" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Thu gọn cột Viva và chấm điểm" }));
    expect(screen.getByRole("button", { name: "Mở rộng cột Viva và chấm điểm" })).toBeInTheDocument();
  });

  it("requests and renders a stored PDF preview", async () => {
    listSubmissionArtifacts.mockResolvedValue([{
      id: "pdf-1", artifact_type: "FILE", original_name: "report.pdf", media_type: "application/pdf",
      scan_status: "PENDING", paths: [], can_preview: true,
    }]);
    getSubmissionArtifactFile.mockResolvedValue({
      artifact_id: "pdf-1", path: "report.pdf", content_base64: "JVBERi0xLjQ=", size_bytes: 8, media_type: "application/pdf",
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /report\.pdf/ }));
    await waitFor(() => expect(getSubmissionArtifactFile).toHaveBeenCalledWith("sub-1", "pdf-1", undefined));
    expect(await screen.findByTitle("Xem trước report.pdf")).toHaveAttribute("src", "data:application/pdf;base64,JVBERi0xLjQ=");
  });

  it("shows the AI proposal only in the grading tab, separate from Viva evidence", async () => {
    renderPage();
    await screen.findByRole("link", { name: /Mở liên kết/ });

    const proposal = screen.getByTestId("ai-rubric-proposal");
    fireEvent.click(screen.getByRole("tab", { name: "Minh chứng & Viva" }));
    expect(proposal).not.toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Chấm điểm" }));
    expect(proposal).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Minh chứng & Viva" }));
    expect(proposal).not.toBeVisible();
  });
});
