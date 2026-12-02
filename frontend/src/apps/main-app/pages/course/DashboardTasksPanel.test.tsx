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
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notificationService } from "../../../../services/notificationService";
import { DashboardTasksPanel } from "./DashboardTasksPanel";

vi.mock("../../../../services/notificationService", () => ({
  notificationService: { dashboardTasks: vi.fn() },
}));

describe("DashboardTasksPanel", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("shows role tasks and links to the underlying assignment", async () => {
    vi.mocked(notificationService.dashboardTasks).mockResolvedValue({
      role: "STUDENT", generated_at: "2026-11-30T10:00:00Z", items: [{
        id: "assignment-1", course_id: "course-1", course_name: "Lập trình web",
        kind: "ASSIGNMENT", title: "Báo cáo nhóm", body: "Bạn hoặc nhóm chưa nộp mốc này.",
        due_at: "2026-12-01T10:00:00Z", state: "UPCOMING", target_url: "/courses/course-1/assignments/assignment-1",
      }],
    });

    render(<MemoryRouter><DashboardTasksPanel /></MemoryRouter>);

    const link = await screen.findByRole("link", { name: /Báo cáo nhóm/ });
    expect(link).toHaveAttribute("href", "/courses/course-1/assignments/assignment-1");
    expect(screen.getByText(/Lập trình web/)).toBeInTheDocument();
    expect(screen.getByText("Sắp đến hạn")).toBeInTheDocument();
  });

  it("has a useful empty state and a retry state", async () => {
    vi.mocked(notificationService.dashboardTasks).mockResolvedValueOnce({ role: "STUDENT", generated_at: "2026-11-30T10:00:00Z", items: [] })
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ role: "NONE", generated_at: "2026-11-30T10:00:00Z", items: [] });
    render(<MemoryRouter><DashboardTasksPanel /></MemoryRouter>);
    expect(await screen.findByText("Bạn đã theo kịp công việc")).toBeInTheDocument();

    const { fireEvent } = await import("@testing-library/react");
    fireEvent.click(screen.getByRole("button", { name: "Tải lại việc cần làm" }));
    expect(await screen.findByText("Chưa tải được danh sách.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(screen.getByText("Bạn đã theo kịp công việc")).toBeInTheDocument());
  });
});
