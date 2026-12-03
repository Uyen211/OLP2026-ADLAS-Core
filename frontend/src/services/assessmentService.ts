// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { assessmentAuthoringService } from "./assessment/authoringService";
import { assessmentGroupService } from "./assessment/groupService";
import { assessmentRubricService } from "./assessment/rubricService";
import { assessmentSubmissionService } from "./assessment/submissionService";

export const assessmentService = {
  ...assessmentSubmissionService,
  ...assessmentAuthoringService,
  ...assessmentRubricService,
  ...assessmentGroupService,
};
