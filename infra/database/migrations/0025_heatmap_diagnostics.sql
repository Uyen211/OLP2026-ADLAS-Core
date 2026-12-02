-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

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
