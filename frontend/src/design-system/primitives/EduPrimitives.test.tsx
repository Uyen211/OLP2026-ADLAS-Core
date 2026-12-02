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

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EduButton } from "./EduButton";
import { EduInput } from "./EduInput";
import { EduCard } from "./EduCard";
import { EduBadge } from "./EduBadge";
import { EduTabs } from "./EduTabs";
import { EduEmptyState } from "./EduEmptyState";
import { EduConfirmDialog } from "./EduConfirmDialog";
import { WorkspaceShell } from "../patterns/WorkspaceShell";
import { RequestState } from "../patterns/RequestState";

describe("EduPrimitives (Design System - Crisp Sky & Solar Academy)", () => {
  describe("EduButton", () => {
    it("renders children and handles click event", () => {
      const handleClick = vi.fn();
      render(<EduButton onClick={handleClick}>Lưu thay đổi</EduButton>);

      const button = screen.getByRole("button", { name: "Lưu thay đổi" });
      expect(button).toBeDefined();
      fireEvent.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("disables interaction when isLoading is true", () => {
      const handleClick = vi.fn();
      render(
        <EduButton isLoading onClick={handleClick}>
          Đang nộp bài
        </EduButton>
      );

      const button = screen.getByRole("button");
      expect(button).toHaveProperty("disabled", true);
      fireEvent.click(button);
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe("EduInput", () => {
    it("renders label and handles value changes", () => {
      const handleChange = vi.fn();
      render(
        <EduInput
          label="Mã định danh sinh viên"
          placeholder="Nhập MSSV"
          onChange={handleChange}
        />
      );

      expect(screen.getByText("Mã định danh sinh viên")).toBeDefined();
      const input = screen.getByPlaceholderText("Nhập MSSV");
      fireEvent.change(input, { target: { value: "SV2026001" } });
      expect(handleChange).toHaveBeenCalled();
    });

    it("displays error message when provided", () => {
      render(
        <EduInput
          label="Mật khẩu"
          error="Mật khẩu phải chứa ít nhất 8 ký tự"
        />
      );

      expect(screen.getByText("Mật khẩu phải chứa ít nhất 8 ký tự")).toBeDefined();
    });
  });

  describe("EduCard", () => {
    it("renders title, description and content", () => {
      render(
        <EduCard title="Thông tin học phần" subtitle="Học kỳ 1 - 2026">
          <p>Nội dung chi tiết</p>
        </EduCard>
      );

      expect(screen.getByText("Thông tin học phần")).toBeDefined();
      expect(screen.getByText("Học kỳ 1 - 2026")).toBeDefined();
      expect(screen.getByText("Nội dung chi tiết")).toBeDefined();
    });
  });

  describe("EduBadge", () => {
    it("renders badge text with proper role styling", () => {
      render(<EduBadge variant="amber">Đang chấm điểm</EduBadge>);
      expect(screen.getByText("Đang chấm điểm")).toBeDefined();
    });
  });

  describe("EduTabs", () => {
    it("renders tabs and triggers onTabChange", () => {
      const handleTabChange = vi.fn();
      const tabs = [
        { id: "overview", label: "Tổng quan" },
        { id: "rubric", label: "Tiêu chí Rubric" },
      ];

      render(
        <EduTabs
          tabs={tabs}
          activeTab="overview"
          onTabChange={handleTabChange}
        />
      );

      const rubricTab = screen.getByText("Tiêu chí Rubric");
      fireEvent.click(rubricTab);
      expect(handleTabChange).toHaveBeenCalledWith("rubric");
    });
  });

  describe("EduEmptyState", () => {
    it("renders title, description and action button", () => {
      render(
        <EduEmptyState
          title="Chưa có bài tập"
          description="Giảng viên chưa công bố bài tập nào trong lớp."
          action={<button>Tạo bài tập đầu tiên</button>}
        />
      );

      expect(screen.getByText("Chưa có bài tập")).toBeDefined();
      expect(screen.getByText("Giảng viên chưa công bố bài tập nào trong lớp.")).toBeDefined();
      expect(screen.getByText("Tạo bài tập đầu tiên")).toBeDefined();
    });
  });

  describe("EduConfirmDialog", () => {
    it("renders confirmation dialog when isOpen is true", () => {
      const handleConfirm = vi.fn();
      const handleClose = vi.fn();

      render(
        <EduConfirmDialog
          isOpen={true}
          title="Xác nhận nộp bài thi"
          message="Bạn sẽ không thể chỉnh sửa bài sau khi đã gửi."
          onConfirm={handleConfirm}
          onClose={handleClose}
          confirmLabel="Nộp bài ngay"
        />
      );

      expect(screen.getByText("Xác nhận nộp bài thi")).toBeDefined();
      const confirmBtn = screen.getByRole("button", { name: "Nộp bài ngay" });
      fireEvent.click(confirmBtn);
      expect(handleConfirm).toHaveBeenCalledTimes(1);
    });
  });

  describe("WorkspaceShell", () => {
    it("renders workspace header, tabs and child content", () => {
      const tabs = [
        { id: "content", label: "Nội dung đề" },
        { id: "settings", label: "Cài đặt" },
      ];

      render(
        <WorkspaceShell
          title="Kiểm tra giữa kỳ Kiến trúc Phần mềm"
          tabs={tabs}
          activeTab="content"
        >
          <div data-testid="workspace-content">Nội dung bài thi</div>
        </WorkspaceShell>
      );

      expect(screen.getByText("Kiểm tra giữa kỳ Kiến trúc Phần mềm")).toBeDefined();
      expect(screen.getByText("Nội dung đề")).toBeDefined();
      expect(screen.getByTestId("workspace-content")).toBeDefined();
    });
  });

  describe("RequestState", () => {
    it("renders loading message when status is loading", () => {
      render(<RequestState status="loading" loadingMessage="Đang tải danh sách bài tập…" />);
      expect(screen.getByText("Đang tải danh sách bài tập…")).toBeDefined();
    });

    it("renders error alert with retry button", () => {
      const handleRetry = vi.fn();
      render(
        <RequestState
          status="error"
          errorMessage="Mất kết nối máy chủ"
          onRetry={handleRetry}
        />
      );

      expect(screen.getByText("Mất kết nối máy chủ")).toBeDefined();
      const retryBtn = screen.getByRole("button", { name: /thử lại/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });
  });
});
