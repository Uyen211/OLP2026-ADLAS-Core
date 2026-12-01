// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "./Button";
import { Input, Textarea, Select } from "./Input";
import { Badge } from "./Badge";
import { AIPolicyBadge } from "./AIPolicyBadge";
import { AISurface } from "./AISurface";
import { Dialog } from "./Dialog";
import { Drawer } from "./Drawer";
import { Skeleton, EmptyState, ErrorState } from "./States";

describe("PAPER / PLAY v1.1 Core Primitives", () => {
  it("Button renders primary variant with ink text token and preserves label span when loading", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Nộp bài
      </Button>
    );

    const btn = screen.getByRole("button", { name: "Nộp bài" });
    expect(btn.className).toContain("text-[var(--color-on-primary)]");
    expect(btn.className).toContain("bg-[var(--color-primary)]");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="primary" loading onClick={onClick}>
        Nộp bài
      </Button>
    );
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Nộp bài").className).toContain("invisible");
  });

  it("Input, Textarea, and Select expose aria-invalid and inline alert on error", () => {
    render(
      <div>
        <Input label="Email" error="Email không hợp lệ" />
        <Textarea label="Ghi chú" error="Vui lòng nhập ghi chú" />
        <Select label="Vai trò" error="Chọn vai trò">
          <option value="student">Sinh viên</option>
        </Select>
      </div>
    );

    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Ghi chú")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Vai trò")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getAllByRole("alert")).toHaveLength(3);
  });

  it("Badge and AIPolicyBadge pair semantic color with icon and text", () => {
    render(
      <div>
        <Badge variant="citrus-lime">Hoàn thành mốc 1</Badge>
        <AIPolicyBadge level="GREEN" />
        <AIPolicyBadge level="YELLOW" />
        <AIPolicyBadge level="RED" locale="en" />
      </div>
    );

    expect(screen.getByText("Hoàn thành mốc 1")).toBeInTheDocument();
    expect(screen.getByTestId("ai-policy-badge-green")).toHaveTextContent(
      "AI Xanh — Cho phép có trích dẫn"
    );
    expect(screen.getByTestId("ai-policy-badge-yellow")).toHaveTextContent(
      "AI Vàng — Giới hạn có kiểm soát"
    );
    expect(screen.getByTestId("ai-policy-badge-red")).toHaveTextContent(
      "AI Red — No AI permitted"
    );
  });

  it("AISurface renders soft-lavender container, visible AI label, and evidence slot", () => {
    render(
      <AISurface
        title="Gợi ý nhận xét"
        evidence={<span>Nguồn: Rubric tiêu chí #2</span>}
      >
        <p>Đề xuất bổ sung ví dụ minh họa.</p>
      </AISurface>
    );

    const surface = screen.getByTestId("ai-surface");
    expect(surface.className).toContain("bg-[var(--color-soft-lavender)]");
    expect(screen.getByText("AI")).toBeInTheDocument();
    expect(screen.getByText("Nguồn: Rubric tiêu chí #2")).toBeInTheDocument();
  });

  it("Dialog and Drawer close on Escape key", () => {
    const onDialogClose = vi.fn();
    const onDrawerClose = vi.fn();

    render(
      <div>
        <Dialog isOpen title="Xác nhận" onClose={onDialogClose}>
          <p>Nội dung hộp thoại</p>
        </Dialog>
        <Drawer isOpen title="Chi tiết minh chứng" onClose={onDrawerClose}>
          <p>Nội dung ngăn kéo</p>
        </Drawer>
      </div>
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDialogClose).toHaveBeenCalledTimes(1);
    expect(onDrawerClose).toHaveBeenCalledTimes(1);
  });

  it("Skeleton, EmptyState, and ErrorState render recovery actions", () => {
    const onAction = vi.fn();
    const onRetry = vi.fn();

    render(
      <div>
        <Skeleton variant="card" />
        <EmptyState
          title="Chưa có bài nộp"
          description="Tạo bài tập mới để bắt đầu."
          actionLabel="Tạo bài tập"
          onAction={onAction}
        />
        <ErrorState
          message="Không thể kết nối máy chủ."
          correlationId="REQ-404"
          onRetry={onRetry}
        />
      </div>
    );

    fireEvent.click(screen.getByRole("button", { name: "Tạo bài tập" }));
    expect(onAction).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Tải lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/REQ-404/)).toBeInTheDocument();
  });
});
