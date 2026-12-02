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

-- Add late-entry configuration while keeping legacy columns readable during rollout.
ALTER TABLE examination.quizzes
    ADD COLUMN IF NOT EXISTS late_entry_minutes INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS late_entry_policy VARCHAR(30) NOT NULL DEFAULT 'SHRINK_TO_CLOSE';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_quiz_late_entry_minutes') THEN
        ALTER TABLE examination.quizzes
            ADD CONSTRAINT chk_quiz_late_entry_minutes CHECK (late_entry_minutes BETWEEN 0 AND 120);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_quiz_late_entry_policy') THEN
        ALTER TABLE examination.quizzes
            ADD CONSTRAINT chk_quiz_late_entry_policy
            CHECK (late_entry_policy IN ('SHRINK_TO_CLOSE', 'FULL_DURATION'));
    END IF;
END $$;

COMMENT ON COLUMN examination.quizzes.late_entry_minutes IS
    'Extra minutes after available_until during which a new attempt may start.';
COMMENT ON COLUMN examination.quizzes.late_entry_policy IS
    'SHRINK_TO_CLOSE ends at the configured close plus late-entry grace; FULL_DURATION grants the full time limit.';
