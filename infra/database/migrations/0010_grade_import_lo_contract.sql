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

-- Bring installations that created these tables through 0008 in line with
-- installations that already had the tables from bootstrap 23.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='gradebook'
               AND table_name='grade_import_batches' AND column_name='actor_id')
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='gradebook'
               AND table_name='grade_import_batches' AND column_name='imported_by') THEN
        ALTER TABLE gradebook.grade_import_batches RENAME COLUMN actor_id TO imported_by;
        ALTER TABLE gradebook.grade_import_batches RENAME COLUMN template_hash TO template_digest_sha256;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='gradebook'
               AND table_name='grade_import_rows' AND column_name='parsed_value')
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='gradebook'
               AND table_name='grade_import_rows' AND column_name='parsed_score') THEN
        ALTER TABLE gradebook.grade_import_rows RENAME COLUMN user_id TO student_id;
        ALTER TABLE gradebook.grade_import_rows RENAME COLUMN parsed_value TO parsed_score;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='assessment'
               AND table_name='assignment_learning_objectives' AND column_name='id') THEN
        ALTER TABLE assessment.assignment_learning_objectives ADD COLUMN id uuid DEFAULT gen_random_uuid();
        ALTER TABLE assessment.assignment_learning_objectives DROP CONSTRAINT assignment_learning_objectives_pkey;
        ALTER TABLE assessment.assignment_learning_objectives ALTER COLUMN milestone_id DROP NOT NULL;
        ALTER TABLE assessment.assignment_learning_objectives ADD PRIMARY KEY (id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='examination'
               AND table_name='question_learning_objectives' AND column_name='is_confirmed') THEN
        ALTER TABLE examination.question_learning_objectives ADD COLUMN source varchar(20) NOT NULL DEFAULT 'INSTRUCTOR';
        ALTER TABLE examination.question_learning_objectives ADD COLUMN is_confirmed boolean NOT NULL DEFAULT true;
        UPDATE examination.question_learning_objectives
        SET is_confirmed = mapping_status = 'APPROVED',
            source = CASE WHEN suggested_by = 'AI' THEN 'AI_SUGGESTED' ELSE 'INSTRUCTOR' END;
        ALTER TABLE examination.question_learning_objectives ALTER COLUMN mapping_status SET DEFAULT 'APPROVED';
    END IF;
END
$$;

ALTER TABLE assessment.assignment_learning_objectives
    ADD COLUMN IF NOT EXISTS contribution_weight numeric(6,3) NOT NULL DEFAULT 1 CHECK (contribution_weight > 0);
CREATE UNIQUE INDEX IF NOT EXISTS uq_assignment_lo_without_milestone
    ON assessment.assignment_learning_objectives (assignment_id, lo_id) WHERE milestone_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_assignment_lo_with_milestone
    ON assessment.assignment_learning_objectives (assignment_id, milestone_id, lo_id) WHERE milestone_id IS NOT NULL;

ALTER TABLE gradebook.grade_import_batches
    ADD COLUMN IF NOT EXISTS original_filename varchar(255) NOT NULL DEFAULT 'grade-import';
ALTER TABLE gradebook.grade_import_rows
    ADD COLUMN IF NOT EXISTS raw_values jsonb NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS committed_grade_id uuid REFERENCES gradebook.grades(id) ON DELETE SET NULL;
ALTER TABLE gradebook.grade_import_rows
    ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','VALID','INVALID','COMMITTED','SKIPPED')),
    ADD COLUMN IF NOT EXISTS committed_at timestamptz;
