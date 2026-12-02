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

-- P4: immutable submission versions, group-level submissions and configurable Viva.
ALTER TABLE assessment.assignments
    ADD COLUMN IF NOT EXISTS viva_difficulty VARCHAR(10) NOT NULL DEFAULT 'MEDIUM';
ALTER TABLE assessment.assignment_milestones
    ADD COLUMN IF NOT EXISTS viva_difficulty VARCHAR(10) NOT NULL DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS viva_question_count INTEGER NOT NULL DEFAULT 3;
ALTER TABLE assessment.assignment_submissions
    ADD COLUMN IF NOT EXISTS idempotency_key UUID;
ALTER TABLE assessment.submission_summaries
    ADD COLUMN IF NOT EXISTS digest_type VARCHAR(20),
    ADD COLUMN IF NOT EXISTS summary_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE assessment.viva_member_sessions DROP CONSTRAINT IF EXISTS chk_viva_member_status;
ALTER TABLE assessment.viva_member_sessions ADD CONSTRAINT chk_viva_member_status
    CHECK (status IN ('PENDING', 'GENERATING', 'READY', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED', 'FAILED', 'HUMAN_REVIEW'));

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_assignment_viva_difficulty') THEN
        ALTER TABLE assessment.assignments ADD CONSTRAINT chk_assignment_viva_difficulty
            CHECK (viva_difficulty IN ('EASY', 'MEDIUM', 'HARD'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_milestone_viva_difficulty') THEN
        ALTER TABLE assessment.assignment_milestones ADD CONSTRAINT chk_milestone_viva_difficulty
            CHECK (viva_difficulty IN ('EASY', 'MEDIUM', 'HARD'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_milestone_viva_question_count') THEN
        ALTER TABLE assessment.assignment_milestones ADD CONSTRAINT chk_milestone_viva_question_count
            CHECK (viva_question_count BETWEEN 1 AND 10);
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_group_submission_version
    ON assessment.assignment_submissions
       (assignment_id, group_id, COALESCE(milestone_id, '00000000-0000-0000-0000-000000000000'::uuid), version)
    WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_group_submission_idempotency
    ON assessment.assignment_submissions (assignment_id, group_id, idempotency_key)
    WHERE group_id IS NOT NULL AND idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_individual_submission_idempotency
    ON assessment.assignment_submissions (assignment_id, user_id, idempotency_key)
    WHERE group_id IS NULL AND idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_assignment_submission_snapshot
    ON assessment.assignment_submissions (assignment_id, milestone_id, group_id, submitted_at DESC);
