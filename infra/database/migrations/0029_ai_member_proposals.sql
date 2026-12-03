-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

-- Store per-member AI score proposals for group assignments.
ALTER TABLE gradebook.ai_grading_suggestions
    ADD COLUMN IF NOT EXISTS member_proposals JSONB NOT NULL DEFAULT '[]'::jsonb;
