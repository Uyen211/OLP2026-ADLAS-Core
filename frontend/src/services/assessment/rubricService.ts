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
  PledgeSignRequest,
  PledgeSignResponse,
  PledgeStatusResponse,
  RubricResponse,
  RubricSaveRequest,
} from "../../types/assessment";

export const assessmentRubricService = {
  getRubric(assignmentId: string): Promise<RubricResponse> {
    return httpRequest<RubricResponse>(
      `/assessments/assignments/${assignmentId}/rubric`
    );
  },

  /**
   * [Giảng viên] Tạo mới hoặc cập nhật bảng Rubric 4 mức độ (tổng điểm bắt buộc 10.0)
   */
  saveRubric(
    assignmentId: string,
    payload: RubricSaveRequest
  ): Promise<RubricResponse> {
    return httpRequest<RubricResponse>(
      `/assessments/assignments/${assignmentId}/rubric`,
      {
        method: "PUT",
        body: payload,
      }
    );
  },

  /**
   * Lấy trạng thái ký cam kết liêm chính học thuật và danh sách 3 điều khoản
   */
  getIntegrityPledge(assignmentId: string): Promise<PledgeStatusResponse> {
    return httpRequest<PledgeStatusResponse>(
      `/assessments/assignments/${assignmentId}/integrity-pledge`
    );
  },

  /**
   * [Sinh viên] Ký xác nhận cam kết liêm chính học thuật điện tử (BR-11 / BR-PLG-02)
   */
  signIntegrityPledge(
    assignmentId: string,
    payload: PledgeSignRequest
  ): Promise<PledgeSignResponse> {
    return httpRequest<PledgeSignResponse>(
      `/assessments/assignments/${assignmentId}/integrity-pledge`,
      {
        method: "POST",
        body: payload,
      }
    );
  },

  // ----------------------------------------------------------------------
  // Milestones, Topics, Groups, Peer Review (TV3 Realigned)
  // ----------------------------------------------------------------------
};
