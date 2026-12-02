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

-- Gradebook may be configured in drafts; exact 100% is required before calculation.
ALTER TABLE gradebook.gradebook_groups
    DROP CONSTRAINT IF EXISTS gradebook_groups_weight_percent_check,
    DROP CONSTRAINT IF EXISTS chk_gradebook_group_weight,
    ADD CONSTRAINT chk_gradebook_group_weight CHECK (weight_percent BETWEEN 0 AND 100),
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE gradebook.gradebook_columns
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS gradebook.course_gradebook_versions (
    course_id UUID PRIMARY KEY REFERENCES course.courses(id) ON DELETE CASCADE,
    structure_version INTEGER NOT NULL DEFAULT 1 CHECK (structure_version >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gradebook_source_column
    ON gradebook.gradebook_columns(course_id, item_type, item_id)
    WHERE item_id IS NOT NULL AND item_type IN ('ASSIGNMENT', 'EXAMINATION');
