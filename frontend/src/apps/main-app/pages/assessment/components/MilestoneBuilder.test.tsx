// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MilestoneBuilder } from "./MilestoneBuilder";

describe("MilestoneBuilder", () => {
  it("shows allocated and remaining weight, due+5 default, and grading metadata controls", () => {
    const onChange = vi.fn();
    const { rerender } = render(<MilestoneBuilder milestones={[]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Thêm giai đoạn" }));
    const created = onChange.mock.calls[0][0][0];
    expect(new Date(created.until_date).getTime() - new Date(created.due_date).getTime()).toBe(5 * 86400000);
    expect(created.weight_percent).toBe(100);
    expect(created.is_graded).toBe(true);
    expect(created.grade_category).toBe("ASSIGNMENT");

    const milestones = [{ ...created, weight_percent: 40 }, { ...created, title: "Mốc 2", weight_percent: 40 }];
    rerender(<MilestoneBuilder milestones={milestones} onChange={onChange} />);
    expect(screen.getByText("80.0%")).toBeInTheDocument();
    expect(screen.getAllByText('Nhóm "Bài tập": đã dùng 40% · còn trống 60% có thể điền')).toHaveLength(2);

    const overMilestones = [{ ...created, weight_percent: 60 }, { ...created, title: "Mốc 2", weight_percent: 60 }];
    rerender(<MilestoneBuilder milestones={overMilestones} onChange={onChange} />);
    expect(screen.getByText(/chỉ còn trống 100% nhưng các mốc đang phân bổ 120%/)).toBeInTheDocument();

    rerender(<MilestoneBuilder milestones={[created]} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText("Mốc này được tính điểm"));
    expect(onChange).toHaveBeenLastCalledWith([{ ...created, is_graded: false, grade_category: null, weight_percent: 0 }]);
  });
});
