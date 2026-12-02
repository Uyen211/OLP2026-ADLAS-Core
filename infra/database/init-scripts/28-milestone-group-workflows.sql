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

-- P3: preserve milestone scoring configuration and group lifecycle history.
ALTER TABLE assessment.assignment_milestones
    ADD COLUMN IF NOT EXISTS note TEXT,
    ADD COLUMN IF NOT EXISTS guide_artifact_key VARCHAR(500),
    ADD COLUMN IF NOT EXISTS grade_category VARCHAR(20),
    ADD COLUMN IF NOT EXISTS is_graded BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE assessment.student_groups
    ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_milestone_grade_category') THEN
        ALTER TABLE assessment.assignment_milestones
            ADD CONSTRAINT chk_milestone_grade_category
            CHECK (grade_category IS NULL OR grade_category IN ('ASSIGNMENT', 'MIDTERM', 'FINAL'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS assessment.group_leader_nominations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES assessment.student_groups(id) ON DELETE RESTRICT,
    candidate_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    nominated_by UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'CONFIRMED', 'TIED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    CONSTRAINT uq_group_leader_nomination UNIQUE (group_id, candidate_id)
);
CREATE INDEX IF NOT EXISTS ix_group_leader_nominations_group_status
    ON assessment.group_leader_nominations(group_id, status);

CREATE TABLE IF NOT EXISTS assessment.group_leader_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES assessment.student_groups(id) ON DELETE RESTRICT,
    nomination_id UUID NOT NULL REFERENCES assessment.group_leader_nominations(id) ON DELETE RESTRICT,
    voter_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    decision VARCHAR(8) NOT NULL DEFAULT 'YES',
    voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_group_leader_vote UNIQUE (nomination_id, voter_id)
);
ALTER TABLE assessment.group_leader_votes DROP CONSTRAINT IF EXISTS uq_group_leader_vote;
ALTER TABLE assessment.group_leader_votes
    ADD CONSTRAINT uq_group_leader_vote UNIQUE (nomination_id, voter_id);
ALTER TABLE assessment.group_leader_votes
    ADD COLUMN IF NOT EXISTS decision VARCHAR(8) NOT NULL DEFAULT 'YES';
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_group_leader_vote_decision') THEN
        ALTER TABLE assessment.group_leader_votes
            ADD CONSTRAINT chk_group_leader_vote_decision CHECK (decision IN ('YES', 'NO'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS assessment.group_management_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES assessment.student_groups(id) ON DELETE RESTRICT,
    actor_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    action VARCHAR(40) NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_group_management_audit_group_created
    ON assessment.group_management_audit(group_id, created_at DESC);

CREATE OR REPLACE FUNCTION assessment.enforce_one_group_per_assignment_member()
RETURNS TRIGGER AS $$
DECLARE assignment_key UUID;
BEGIN
    SELECT assignment_id INTO assignment_key
    FROM assessment.student_groups WHERE id = NEW.group_id;
    IF assignment_key IS NULL THEN
        RAISE EXCEPTION 'Group does not exist' USING ERRCODE = 'foreign_key_violation';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(assignment_key::text || ':' || NEW.student_id::text, 0));
    IF EXISTS (
        SELECT 1 FROM assessment.group_members gm
        JOIN assessment.student_groups sg ON sg.id = gm.group_id
        WHERE sg.assignment_id = assignment_key
          AND gm.student_id = NEW.student_id
          AND gm.group_id <> NEW.group_id
    ) THEN
        RAISE EXCEPTION 'Student already belongs to a group for this assignment'
            USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_one_group_per_assignment_member ON assessment.group_members;
CREATE TRIGGER trg_one_group_per_assignment_member
    BEFORE INSERT OR UPDATE OF group_id, student_id ON assessment.group_members
    FOR EACH ROW EXECUTE FUNCTION assessment.enforce_one_group_per_assignment_member();
