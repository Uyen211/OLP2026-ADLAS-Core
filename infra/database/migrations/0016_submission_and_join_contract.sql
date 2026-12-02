-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

-- TV3/TV1 contract hardening: draft artifact lifecycle and join-code rotation metadata.
ALTER TABLE assessment.submission_drafts
    ADD COLUMN IF NOT EXISTS artifact_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMPTZ;

ALTER TABLE course.courses
    ADD COLUMN IF NOT EXISTS join_code_hash VARCHAR(128),
    ADD COLUMN IF NOT EXISTS join_code_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_courses_join_code_hash
    ON course.courses (join_code_hash) WHERE join_code_hash IS NOT NULL;
