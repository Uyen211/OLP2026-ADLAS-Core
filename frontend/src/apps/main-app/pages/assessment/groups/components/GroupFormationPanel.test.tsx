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

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GroupFormationPanel } from "./GroupFormationPanel";

const { service } = vi.hoisted(() => ({ service: {
  listGroupJoinRequests: vi.fn(), listMyGroupJoinRequests: vi.fn(), getGroupLeaderElection: vi.fn(),
  joinGroupByCode: vi.fn(), joinGroupById: vi.fn(), withdrawGroupJoinRequest: vi.fn(),
  createGroup: vi.fn(), decideGroupJoinRequest: vi.fn(), nominateGroupLeader: vi.fn(), voteGroupLeader: vi.fn(),
}}));
vi.mock("../../../../../../services/assessmentService", () => ({ assessmentService: service }));

const group = { id: "group-1", assignment_id: "assignment-1", group_name: "Nhóm 1", join_code: "ABC123", leader_student_id: "leader-1", is_finalized: false, members: [], created_at: "2026-01-01T00:00:00Z" };

describe("GroupFormationPanel join request flow", () => {
  beforeEach(() => {
    Object.values(service).forEach((method) => method.mockReset());
    service.listMyGroupJoinRequests.mockResolvedValue([]);
    service.joinGroupByCode.mockResolvedValue({ id: "request-1", group_id: "group-1", requester_id: "student-1", status: "PENDING", requested_at: "2026-01-01T00:00:00Z" });
    service.withdrawGroupJoinRequest.mockResolvedValue({ id: "request-1", group_id: "group-1", requester_id: "student-1", status: "WITHDRAWN", requested_at: "2026-01-01T00:00:00Z" });
  });

  it("shows that joining waits for approval and lets the requester withdraw", async () => {
    render(<GroupFormationPanel assignmentId="assignment-1" currentGroup={null} allGroups={[group]} userId="student-1" />);
    fireEvent.change(screen.getByLabelText("Mã mời nhóm (6 ký tự)"), { target: { value: "ABC123" } });
    fireEvent.click(screen.getByRole("button", { name: "Gia nhập bằng mã mời" }));
    expect(await screen.findByText("Đang chờ leader duyệt")).toBeInTheDocument();
    expect(service.joinGroupByCode).toHaveBeenCalledWith("assignment-1", "ABC123");
    fireEvent.click(screen.getByRole("button", { name: "Rút yêu cầu" }));
    expect(await screen.findByText("Đã rút")).toBeInTheDocument();
    expect(service.withdrawGroupJoinRequest).toHaveBeenCalledWith("request-1");
  });
});
