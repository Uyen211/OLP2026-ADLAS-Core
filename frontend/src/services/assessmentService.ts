/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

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
