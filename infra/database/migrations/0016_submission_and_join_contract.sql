-- ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core | Framework: EBAF
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.0
-- @author    ADLAS Team (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
-- This software is open-source under the MIT License for unrestricted educational reuse.

-- TV3/TV1 contract hardening: draft artifact lifecycle and join-code rotation metadata.
ALTER TABLE assessment.submission_drafts
    ADD COLUMN IF NOT EXISTS artifact_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMPTZ;

ALTER TABLE course.courses
    ADD COLUMN IF NOT EXISTS join_code_hash VARCHAR(128),
    ADD COLUMN IF NOT EXISTS join_code_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_courses_join_code_hash
    ON course.courses (join_code_hash) WHERE join_code_hash IS NOT NULL;
