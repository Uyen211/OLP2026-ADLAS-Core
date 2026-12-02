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

-- Add target total fields without rewriting legacy totals. The application
-- cutover is performed only after backfill and parity checks in B6.
ALTER TABLE gradebook.course_final_grades
    ADD COLUMN IF NOT EXISTS system_total_score_10 NUMERIC(4, 1),
    ADD COLUMN IF NOT EXISTS official_total_score_10 NUMERIC(4, 1),
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'PROVISIONAL';

ALTER TABLE gradebook.grade_calculation_runs
    ADD COLUMN IF NOT EXISTS system_total_score_10 NUMERIC(4, 1),
    ADD COLUMN IF NOT EXISTS official_total_score_10 NUMERIC(4, 1);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'gradebook.course_final_grades'::regclass
          AND conname = 'chk_course_final_grade_status'
    ) THEN
        ALTER TABLE gradebook.course_final_grades
            ADD CONSTRAINT chk_course_final_grade_status
            CHECK (status IN ('PROVISIONAL', 'PROPOSED', 'OFFICIAL'));
    END IF;
END $$;
