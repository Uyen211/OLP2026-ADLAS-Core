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

-- Preserve the exact source evidence for official grades and instructor-only
-- score corrections that do not originate from a student appeal.

ALTER TABLE gradebook.grades
    ADD COLUMN IF NOT EXISTS late_penalty_applied NUMERIC(8, 2) NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_grade_late_penalty_nonnegative') THEN
        ALTER TABLE gradebook.grades
            ADD CONSTRAINT chk_grade_late_penalty_nonnegative
            CHECK (late_penalty_applied >= 0);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS examination.manual_score_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_submission_id UUID NOT NULL REFERENCES examination.quiz_submissions(id) ON DELETE RESTRICT,
    actor_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    old_score NUMERIC(4, 2) NOT NULL CHECK (old_score BETWEEN 0 AND 10),
    new_score NUMERIC(4, 2) NOT NULL CHECK (new_score BETWEEN 0 AND 10),
    reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 30 AND 4000),
    feedback TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_manual_exam_adjustments_submission_created
    ON examination.manual_score_adjustments (quiz_submission_id, created_at DESC);

COMMENT ON COLUMN gradebook.grades.late_penalty_applied IS
    'Late deduction already included in official_score; persisted so grade calculation evidence can explain the net score.';
COMMENT ON TABLE examination.manual_score_adjustments IS
    'Instructor score correction for one quiz attempt without an appeal; append-only decision evidence separate from student quiz_regrades.';
