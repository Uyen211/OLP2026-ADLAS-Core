-- A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core | Framework: EBAF
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.0
-- @author    TLU-TNU (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
-- This software is open-source under the MIT License for unrestricted educational reuse.

-- Allow per-milestone submission versioning for both group and individual submissions.
ALTER TABLE assessment.assignment_submissions
  DROP CONSTRAINT IF EXISTS uq_assignment_user_version;

CREATE UNIQUE INDEX IF NOT EXISTS uq_individual_submission_version
  ON assessment.assignment_submissions (
    assignment_id,
    user_id,
    COALESCE(milestone_id, '00000000-0000-0000-0000-000000000000'::uuid),
    version
  )
  WHERE group_id IS NULL;
