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

-- =============================================================================
-- Schema Alignment Migration for TV3 Modules (Course, Assessment, Examination)
-- =============================================================================

-- 1. Course Extensions (T2-P-M1-02, T2-P-M1-03)
ALTER TABLE course.courses DROP CONSTRAINT IF EXISTS courses_credits_check;
ALTER TABLE course.courses ADD CONSTRAINT courses_credits_check CHECK (credits >= 1 AND credits <= 15);

ALTER TABLE course.learning_objectives
    ADD COLUMN IF NOT EXISTS title VARCHAR(150);

-- 2. Assessment Extensions (T2-P-M3-01)
ALTER TABLE assessment.assignments
    ADD COLUMN IF NOT EXISTS max_points NUMERIC(4, 1) NOT NULL DEFAULT 10.0,
    ADD COLUMN IF NOT EXISTS group_formation_mode VARCHAR(30) NOT NULL DEFAULT 'SELF_FORM',
    ADD COLUMN IF NOT EXISTS group_min_size INTEGER NOT NULL DEFAULT 3,
    ADD COLUMN IF NOT EXISTS group_max_size INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS group_formation_deadline TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS topic_management_mode VARCHAR(30) NOT NULL DEFAULT 'INSTRUCTOR_PROVIDED',
    ADD COLUMN IF NOT EXISTS is_peer_review_required BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS submission_schedule_mode VARCHAR(20) NOT NULL DEFAULT 'SINGLE';

ALTER TABLE assessment.assignment_milestones
    ADD COLUMN IF NOT EXISTS is_viva_required BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Examination Extensions (T2-P-M4-01..04)
ALTER TABLE examination.quizzes
    ALTER COLUMN grade_multiplier TYPE NUMERIC(3, 2) USING grade_multiplier::NUMERIC(3, 2),
    ALTER COLUMN grade_multiplier SET DEFAULT 1.00;

ALTER TABLE examination.quiz_submissions
    ADD COLUMN IF NOT EXISTS essay_scores JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Normalize difficulty casing to uppercase to match SQL default 'MEDIUM'
UPDATE examination.questions
SET difficulty = UPPER(difficulty)
WHERE difficulty IS NOT NULL AND difficulty <> UPPER(difficulty);
