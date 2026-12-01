-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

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
