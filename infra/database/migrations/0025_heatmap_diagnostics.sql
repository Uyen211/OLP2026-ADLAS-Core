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

ALTER TABLE analytics.class_diagnostics
    ADD COLUMN IF NOT EXISTS sample_size INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_students INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS coverage_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.0,
    ADD COLUMN IF NOT EXISTS raw_struggle_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.0,
    ADD COLUMN IF NOT EXISTS avg_attempts_to_pass NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS source_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS recompute_version INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'uq_class_diagnostics_course_lo_week'
    ) THEN
        ALTER TABLE analytics.class_diagnostics
            ADD CONSTRAINT uq_class_diagnostics_course_lo_week
            UNIQUE (course_id, lo_id, week_number);
    END IF;
END $$;
