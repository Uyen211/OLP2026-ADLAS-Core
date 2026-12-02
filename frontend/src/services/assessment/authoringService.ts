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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { httpRequest } from "../httpClient";
import type {
  AssignmentAuthoringResponse,
  AssignmentCreateRequest,
  AssignmentDeleteResponse,
  AssignmentUpdateRequest,
  MilestoneCreateRequest,
  MilestoneResponse,
} from "../../types/assessment";

export const assessmentAuthoringService = {
  createAssignment(
    courseId: string,
    payload: AssignmentCreateRequest
  ): Promise<AssignmentAuthoringResponse> {
    return httpRequest<AssignmentAuthoringResponse>(
      `/assessments/courses/${courseId}/assignments`,
      {
        method: "POST",
        body: payload,
      }
    );
  },

  /**
   * [Giảng viên] Cập nhật cấu hình bài tập / đồ án
   */
  updateAssignment(
    assignmentId: string,
    payload: AssignmentUpdateRequest
  ): Promise<AssignmentAuthoringResponse> {
    return httpRequest<AssignmentAuthoringResponse>(
      `/assessments/assignments/${assignmentId}`,
      {
        method: "PUT",
        body: payload,
      }
    );
  },

  /**
   * [Giảng viên] Xuất bản bài tập từ trạng thái Bản nháp
   */
  publishAssignment(assignmentId: string): Promise<AssignmentAuthoringResponse> {
    return httpRequest<AssignmentAuthoringResponse>(
      `/assessments/assignments/${assignmentId}/publish`,
      {
        method: "POST",
      }
    );
  },

  /**
   * [Giảng viên] Xóa bài tập khi chưa có sinh viên nào nộp bài
   */
  deleteAssignment(assignmentId: string): Promise<AssignmentDeleteResponse> {
    return httpRequest<AssignmentDeleteResponse>(
      `/assessments/assignments/${assignmentId}`,
      {
        method: "DELETE",
      }
    );
  },

  /**
   * Lấy cấu trúc Rubric 4 mức độ và trạng thái đóng băng của bài tập
   */
  listMilestones(assignmentId: string): Promise<MilestoneResponse[]> {
    return httpRequest<MilestoneResponse[]>(`/assessments/assignments/${assignmentId}/milestones`);
  },

  updateMilestone(
    assignmentId: string,
    milestoneId: string,
    payload: Partial<MilestoneCreateRequest>
  ): Promise<MilestoneResponse> {
    return httpRequest<MilestoneResponse>(
      `/assessments/assignments/${assignmentId}/milestones/${milestoneId}`,
      {
        method: "PUT",
        body: payload,
      }
    );
  },

  deleteMilestone(assignmentId: string, milestoneId: string): Promise<void> {
    return httpRequest<void>(
      `/assessments/assignments/${assignmentId}/milestones/${milestoneId}`,
      {
        method: "DELETE",
      }
    );
  },

  saveMilestones(assignmentId: string, milestones: MilestoneCreateRequest[]): Promise<MilestoneResponse[]> {
    return httpRequest<MilestoneResponse[]>(`/assessments/assignments/${assignmentId}/milestones/batch`, {
      method: "POST",
      body: { milestones },
    });
  },

};
