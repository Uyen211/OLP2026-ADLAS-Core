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
