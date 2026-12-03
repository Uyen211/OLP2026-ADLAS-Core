-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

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
