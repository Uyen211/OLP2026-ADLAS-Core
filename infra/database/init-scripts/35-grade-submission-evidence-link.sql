-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

-- Link an official grade to the exact assignment submission used as evidence.
-- The grade audit log continues to retain the AI proposal ID and decision.
ALTER TABLE gradebook.grades
    ADD COLUMN IF NOT EXISTS submission_id UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'gradebook.grades'::regclass
          AND conname = 'grades_submission_id_fkey'
    ) THEN
        ALTER TABLE gradebook.grades
            ADD CONSTRAINT grades_submission_id_fkey
            FOREIGN KEY (submission_id)
            REFERENCES assessment.assignment_submissions(id)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_gradebook_grades_submission
    ON gradebook.grades (submission_id)
    WHERE submission_id IS NOT NULL;

COMMENT ON COLUMN gradebook.grades.submission_id IS
    'Assignment submission whose artifact, summary, Viva, and instructor review support this grade.';
