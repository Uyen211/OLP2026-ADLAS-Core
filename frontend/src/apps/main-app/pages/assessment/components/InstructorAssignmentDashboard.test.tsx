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

import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { InstructorAssignmentDashboard } from "./InstructorAssignmentDashboard";
import { AiDisclosureSection } from "./AiDisclosureSection";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseService } from "../../../../../services/courseService";

describe("InstructorAssignmentDashboard & AiDisclosureSection", () => {
  it("renders per-milestone submission counts and handles empty submission history", async () => {
    vi.spyOn(assessmentService, "listAssignmentSubmissions").mockResolvedValue([
      {
        id: "sub-1",
        assignment_id: "asn-1",
        user_id: "stu-1",
        milestone_id: "m-1",
        group_id: null,
        student_name: "Nguyễn Văn A",
        student_email: "a@test.local",
        version: 1,
        self_contribution_pct: 100,
        submitted_at: "2026-12-01T10:00:00Z",
        is_late: false,
        late_penalty_applied: 0,
        status: "SUBMITTED",
        has_ai_digest: false,
        violation_count: 0,
      },
    ]);
    vi.spyOn(courseService, "listRoster").mockResolvedValue({
      items: [
        { user_id: "stu-1", full_name: "Nguyễn Văn A", email: "a@test.local", user_code: "SV01", status: "ACTIVE", enrolled_at: "2026-12-01T00:00:00Z" },
        { user_id: "stu-2", full_name: "Trần Thị B", email: "b@test.local", user_code: "SV02", status: "ACTIVE", enrolled_at: "2026-12-01T00:00:00Z" },
      ],
      total: 2,
      page: 1,
      page_size: 200,
    });

    render(
      <MemoryRouter>
        <InstructorAssignmentDashboard
          courseId="c-1"
          assignment={{
            id: "asn-1",
            course_id: "c-1",
            title: "Bài tập nhiều mốc",
            instructions: "Test",
            submission_type: "HYBRID",
            allowed_extensions: ".zip",
            max_file_size_mb: 25,
            is_group_assignment: false,
            submission_schedule_mode: "MILESTONES",
            due_date: "2026-12-10T00:00:00Z",
            late_penalty_percent: 5,
            is_viva_required: false,
            viva_question_count: 3,
            ai_policy_level: "YELLOW",
            is_published: true,
            submissions: [],
          }}
          milestones={[
            { id: "m-1", assignment_id: "asn-1", title: "Mốc 1", due_date: "2026-12-05T00:00:00Z", weight_percent: 50, is_graded: true, sort_order: 1, is_viva_required: false, viva_question_count: 3 } as any,
            { id: "m-2", assignment_id: "asn-1", title: "Mốc 2", due_date: "2026-12-10T00:00:00Z", weight_percent: 50, is_graded: true, sort_order: 2, is_viva_required: false, viva_question_count: 3 } as any,
          ]}
        />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText("1/2")).toBeInTheDocument());
    expect(screen.getByText("0/2")).toBeInTheDocument();
    expect(screen.getByText("Chưa có bài nộp")).toBeInTheDocument();
  });

  it("does not display Yellow AI wording and marks description optional at 0% AI", () => {
    render(
      <AiDisclosureSection
        normalizedPolicy="YELLOW"
        selfContributionPct={100}
        toolsUsed={[]}
        usageDescription=""
        yellowDescriptionTooShort={false}
        onChangeSelfPct={vi.fn()}
        onToggleTool={vi.fn()}
        onChangeDescription={vi.fn()}
      />
    );
    expect(screen.queryByText(/mức Vàng/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Không bắt buộc khi dùng 0% AI/i)).toBeInTheDocument();
  });
});
