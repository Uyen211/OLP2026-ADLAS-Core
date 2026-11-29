import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InstructorGroupMatrix } from "./InstructorGroupMatrix";

const { service } = vi.hoisted(() => ({ service: {
  listAssignmentGroupRoster: vi.fn(), createGroup: vi.fn(), autoAssignGroups: vi.fn(),
  archiveGroup: vi.fn(), updateGroup: vi.fn(), removeGroupMember: vi.fn(), assignGroupLeader: vi.fn(),
}}));
vi.mock("../../../../services/assessmentService", () => ({ assessmentService: service }));

describe("InstructorGroupMatrix", () => {
  beforeEach(() => {
    Object.values(service).forEach((method) => method.mockReset());
    service.listAssignmentGroupRoster.mockResolvedValue([
      { id: "student-1", full_name: "Sinh viên Một", email: "one@example.test", is_grouped: false },
      { id: "student-2", full_name: "Sinh viên Hai", email: "two@example.test", is_grouped: true },
    ]);
    service.createGroup.mockResolvedValue({ id: "group-1" });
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
});
