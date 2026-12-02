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
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AttendancePage } from "./AttendancePage";

const { attendance }=vi.hoisted(()=>({attendance:{
  list:vi.fn(),getPolicy:vi.fn(),create:vi.fn(),records:vi.fn(),credential:vi.fn(),
  checkIn:vi.fn(),update:vi.fn(),savePolicy:vi.fn(),close:vi.fn(),exportUrl:vi.fn(),
}}));
vi.mock("../../../../services/attendanceService",()=>({attendanceService:attendance}));
vi.mock("../../../../stores/authStore",()=>({
  useAuthStore:(selector:(state:unknown)=>unknown)=>selector({me:{system_role:"USER",course_roles:[{course_id:"course-1",role:"INSTRUCTOR"}]},accessToken:"test"}),
}));

describe("AttendancePage",()=>{
  beforeEach(()=>{
    Object.values(attendance).forEach(method=>method.mockReset());
    attendance.list.mockResolvedValue([]);
    attendance.getPolicy.mockResolvedValue({count_excused_as_present:true,exam_ban_enabled:true,absence_threshold_percent:20,version:1});
    attendance.records.mockResolvedValue([]);
    attendance.create.mockResolvedValue({session_id:"session-1",generation:1,qr_payload:"{\"session_id\":\"session-1\",\"token\":\"secret\"}",pin:"123456",valid_from:new Date().toISOString(),valid_until:new Date(Date.now()+30000).toISOString(),session_expires_at:new Date(Date.now()+300000).toISOString()});
  });

  it("opens a five-minute session and shows the rotating QR/PIN with roster",async()=>{
    render(<MemoryRouter initialEntries={["/courses/course-1/attendance"]}><Routes><Route path="/courses/:courseId/attendance" element={<AttendancePage/>}/></Routes></MemoryRouter>);
    fireEvent.change(await screen.findByLabelText("Tên phiên"),{target:{value:"Buổi 1"}});
    fireEvent.click(screen.getByRole("button",{name:/Mở phiên/}));
    expect(await screen.findByText("123456")).toBeInTheDocument();
    expect(screen.getByText(/Mã số 1/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Buổi 1/ })).toBeInTheDocument();
    expect(attendance.create).toHaveBeenCalledWith("course-1",{title:"Buổi 1",valid_minutes:5,rotation_seconds:30});
  });
});
