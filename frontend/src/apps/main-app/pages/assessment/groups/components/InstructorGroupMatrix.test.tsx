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
import { InstructorGroupMatrix } from "./InstructorGroupMatrix";

const { service } = vi.hoisted(() => ({ service: {
  listAssignmentGroupRoster: vi.fn(), createGroup: vi.fn(), autoAssignGroups: vi.fn(),
  getGroupSubmissionProgress: vi.fn(),
  archiveGroup: vi.fn(), updateGroup: vi.fn(), removeGroupMember: vi.fn(), assignGroupLeader: vi.fn(),
}}));
vi.mock("../../../../../../services/assessmentService", () => ({ assessmentService: service }));

describe("InstructorGroupMatrix", () => {
  beforeEach(() => {
    Object.values(service).forEach((method) => method.mockReset());
    service.listAssignmentGroupRoster.mockResolvedValue([
      { id: "student-1", full_name: "Sinh viên Một", email: "one@example.test", is_grouped: false },
      { id: "student-2", full_name: "Sinh viên Hai", email: "two@example.test", is_grouped: true },
    ]);
    service.createGroup.mockResolvedValue({ id: "group-1" });
    service.getGroupSubmissionProgress.mockResolvedValue({ assignment_id: "assignment-1", groups: [] });
  });

  it("creates a teacher-assigned group only from selected ungrouped students", async () => {
    const onRefresh = vi.fn();
    render(<InstructorGroupMatrix assignmentId="assignment-1" groups={[]} onRefresh={onRefresh} />);
    fireEvent.click(await screen.findByLabelText(/Sinh viên Một/));
    fireEvent.click(screen.getByRole("button", { name: /Tạo nhóm từ lựa chọn/ }));
    await waitFor(() => {
      expect(service.createGroup).toHaveBeenCalledWith("assignment-1", { group_name: undefined, member_ids: ["student-1"] });
      expect(onRefresh).toHaveBeenCalled();
    });
  });

  it("shows group submission state and beneficiary snapshot per checkpoint", async () => {
    service.getGroupSubmissionProgress.mockResolvedValue({ assignment_id: "assignment-1", groups: [{
      group_id: "group-1", group_name: "Nhóm Một", checkpoints: [{
        milestone_id: "milestone-1", milestone_title: "Bản thiết kế", due_at: "2026-12-01T00:00:00Z",
        until_at: null, status: "LATE", submission_id: "submission-1", version: 2,
        submitted_at: "2026-12-01T01:00:00Z", members: [{ student_id: "student-2", student_name: "Sinh viên Hai", status: "SUBMITTED", is_beneficiary: true }],
      }],
    }] });
    render(<InstructorGroupMatrix assignmentId="assignment-1" groups={[]} />);
    expect(await screen.findByText("Đã nộp trễ")).toBeInTheDocument();
    expect(screen.getByText(/Phiên bản v2/)).toBeInTheDocument();
    expect(screen.getByText("Sinh viên Hai: được ghi nhận")).toBeInTheDocument();
  });
});
