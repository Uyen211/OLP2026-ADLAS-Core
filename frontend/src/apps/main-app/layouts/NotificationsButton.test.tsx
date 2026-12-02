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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notificationService } from "../../../services/notificationService";
import { NotificationsButton } from "./NotificationsButton";

vi.mock("../../../services/notificationService", () => ({
  notificationService: {
    list: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
}));

describe("NotificationsButton", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("shows unread count, marks the owned row read, and updates the badge", async () => {
    const item = {
      id: "notification-1", event_type: "GROUP_JOIN_REQUESTED", title: "Yêu cầu tham gia nhóm",
      body: "Sinh viên muốn tham gia nhóm.", target_url: "/assignments/a1/groups",
      occurred_at: "2026-11-30T08:00:00Z", read_at: null,
    };
    vi.mocked(notificationService.list).mockResolvedValue({ items: [item], unread_count: 1 });
    vi.mocked(notificationService.markRead).mockResolvedValue({ ...item, read_at: "2026-11-30T08:01:00Z" });

    render(<MemoryRouter><NotificationsButton /></MemoryRouter>);
    const trigger = await screen.findByRole("button", { name: "Thông báo, 1 chưa đọc" });
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByText("Yêu cầu tham gia nhóm"));

    await waitFor(() => expect(notificationService.markRead).toHaveBeenCalledWith("notification-1"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Thông báo" })).toBeInTheDocument());
  });

  it("marks every notification read in one request", async () => {
    vi.mocked(notificationService.list).mockResolvedValue({
      items: [{ id: "notification-2", event_type: "GRADE_RELEASED", title: "Đã công bố điểm", body: "Điểm đã sẵn sàng.", occurred_at: "2026-11-30T08:00:00Z", read_at: null }],
      unread_count: 1,
    });
    vi.mocked(notificationService.markAllRead).mockResolvedValue(undefined);
    render(<MemoryRouter><NotificationsButton /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Thông báo, 1 chưa đọc" }));
    fireEvent.click(await screen.findByRole("button", { name: /Đánh dấu đã đọc/ }));
    await waitFor(() => expect(notificationService.markAllRead).toHaveBeenCalledOnce());
  });
});
