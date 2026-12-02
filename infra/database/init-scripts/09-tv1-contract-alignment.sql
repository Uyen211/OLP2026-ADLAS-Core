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

-- Additive, rerunnable alignment for TV1 assessment evidence and Gradebook contracts.

-- ---------------------------------------------------------------------------
-- Assessment submission artifacts and immutable evidence metadata
-- ---------------------------------------------------------------------------
ALTER TABLE assessment.assignment_submissions
    ADD COLUMN IF NOT EXISTS rubric_version INTEGER NULL,
    ADD COLUMN IF NOT EXISTS group_beneficiary_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS assessment.submission_artifacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES assessment.assignment_submissions(id) ON DELETE RESTRICT,
    artifact_type VARCHAR(20) NOT NULL CHECK (artifact_type IN ('FILE', 'LINK', 'GIT_SNAPSHOT')),
    storage_key VARCHAR(500),
    original_name VARCHAR(255),
    source_url VARCHAR(1000),
    media_type VARCHAR(120),
    byte_size BIGINT CHECK (byte_size IS NULL OR byte_size >= 0),
    sha256_checksum VARCHAR(64),
    github_commit_sha VARCHAR(64),
    scan_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_submission_artifacts_submission_created
    ON assessment.submission_artifacts (submission_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS uq_submission_artifact_checksum
    ON assessment.submission_artifacts (submission_id, sha256_checksum)
    WHERE sha256_checksum IS NOT NULL;

CREATE OR REPLACE FUNCTION assessment.prevent_submission_artifact_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'assessment.submission_artifacts is immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_submission_artifacts_immutable ON assessment.submission_artifacts;
CREATE TRIGGER trg_submission_artifacts_immutable
    BEFORE UPDATE OR DELETE ON assessment.submission_artifacts
    FOR EACH ROW EXECUTE FUNCTION assessment.prevent_submission_artifact_mutation();

-- Viva state/evidence fields are nullable for compatibility with historical transcripts.
ALTER TABLE assessment.viva_transcripts
    ADD COLUMN IF NOT EXISTS current_question_index INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS duration_seconds INTEGER NULL,
    ADD COLUMN IF NOT EXISTS sealed_at TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS evidence_checksum VARCHAR(64) NULL;

-- ---------------------------------------------------------------------------
-- Gradebook canonical fields. Legacy tables remain in place for safe backfill.
-- ---------------------------------------------------------------------------
ALTER TABLE gradebook.gradebook_groups
    ADD COLUMN IF NOT EXISTS category_scope VARCHAR(20) NOT NULL DEFAULT 'PROCESS',
    ADD COLUMN IF NOT EXISTS distribution_mode VARCHAR(20) NOT NULL DEFAULT 'EQUAL',
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE gradebook.gradebook_columns
    ALTER COLUMN max_points TYPE NUMERIC(6, 2) USING max_points::NUMERIC(6, 2),
    ADD COLUMN IF NOT EXISTS weight_within_group NUMERIC(5, 2) NULL,
    ADD COLUMN IF NOT EXISTS multiplier NUMERIC(6, 2) NULL,
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE gradebook.grades
    ALTER COLUMN proposed_ai_score TYPE NUMERIC(5, 2) USING proposed_ai_score::NUMERIC(5, 2),
    ALTER COLUMN official_score TYPE NUMERIC(5, 2) USING official_score::NUMERIC(5, 2),
    DROP CONSTRAINT IF EXISTS grades_official_score_check,
    ADD COLUMN IF NOT EXISTS override_reason TEXT NULL,
    ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_gradebook_group_scope') THEN
        ALTER TABLE gradebook.gradebook_groups ADD CONSTRAINT chk_gradebook_group_scope
            CHECK (category_scope IN ('PROCESS', 'FINAL'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_gradebook_distribution_mode') THEN
        ALTER TABLE gradebook.gradebook_groups ADD CONSTRAINT chk_gradebook_distribution_mode
            CHECK (distribution_mode IN ('EQUAL', 'CUSTOM', 'MULTIPLIER'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_gradebook_score_range') THEN
        ALTER TABLE gradebook.grades ADD CONSTRAINT chk_gradebook_score_range
            CHECK (official_score IS NULL OR (official_score >= 0 AND official_score <= 1000));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_gradebook_column_weights') THEN
        ALTER TABLE gradebook.gradebook_columns ADD CONSTRAINT chk_gradebook_column_weights
            CHECK ((weight_within_group IS NULL OR weight_within_group > 0)
               AND (multiplier IS NULL OR multiplier > 0)
               AND NOT (weight_within_group IS NOT NULL AND multiplier IS NOT NULL));
    END IF;
END $$;

ALTER TABLE gradebook.course_gradebook_locks ALTER COLUMN is_locked SET DEFAULT FALSE;
ALTER TABLE gradebook.course_gradebook_locks
    ALTER COLUMN locked_at DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS lock_version INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS snapshot_sha256 VARCHAR(64) NULL;

CREATE TABLE IF NOT EXISTS gradebook.course_final_grades (
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    process_score_10 NUMERIC(4, 1),
    final_score_10 NUMERIC(4, 1),
    total_score_10 NUMERIC(4, 1),
    gpa_4 NUMERIC(2, 1),
    letter_grade VARCHAR(2),
    hurdle_status VARCHAR(20) NOT NULL DEFAULT 'NOT_APPLICABLE'
        CHECK (hurdle_status IN ('PASSED', 'FAILED', 'NOT_APPLICABLE')),
    is_provisional BOOLEAN NOT NULL DEFAULT TRUE,
    calculation_version INTEGER NOT NULL DEFAULT 1,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (course_id, user_id)
);

CREATE TABLE IF NOT EXISTS gradebook.grade_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES identity.users(id) ON DELETE RESTRICT,
    course_id UUID REFERENCES course.courses(id) ON DELETE RESTRICT,
    student_id UUID REFERENCES identity.users(id) ON DELETE RESTRICT,
    column_id UUID REFERENCES gradebook.gradebook_columns(id) ON DELETE RESTRICT,
    grade_id UUID REFERENCES gradebook.grades(id) ON DELETE RESTRICT,
    action_type VARCHAR(50) NOT NULL,
    entity_name VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    old_values JSONB,
    new_values JSONB,
    old_score NUMERIC(5, 2),
    new_score NUMERIC(5, 2),
    metadata JSONB,
    reason TEXT,
    correlation_id VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Preserve historic gradebook audit rows while switching readers to the canonical name.
INSERT INTO gradebook.grade_audit_logs
    (id, actor_id, action_type, entity_name, entity_id, old_values, new_values, reason, created_at)
SELECT id, user_id, action_type, entity_name, entity_id, old_values, new_values, reason, created_at
FROM gradebook.audit_logs
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS ix_grade_audit_logs_course_created
    ON gradebook.grade_audit_logs (course_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_grade_audit_logs_student_column_created
    ON gradebook.grade_audit_logs (course_id, student_id, column_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_gradebook_columns_course_group
    ON gradebook.gradebook_columns (course_id, group_id);

CREATE OR REPLACE FUNCTION gradebook.prevent_grade_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'gradebook.grade_audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_grade_audit_logs_immutable ON gradebook.grade_audit_logs;
CREATE TRIGGER trg_grade_audit_logs_immutable
    BEFORE UPDATE OR DELETE ON gradebook.grade_audit_logs
    FOR EACH ROW EXECUTE FUNCTION gradebook.prevent_grade_audit_mutation();

CREATE OR REPLACE FUNCTION gradebook.enforce_course_gradebook_lock()
RETURNS TRIGGER AS $$
DECLARE
    target_column UUID;
    target_course UUID;
    locked BOOLEAN;
BEGIN
    target_column := CASE WHEN TG_OP = 'DELETE' THEN OLD.column_id ELSE NEW.column_id END;
    SELECT course_id INTO target_course
      FROM gradebook.gradebook_columns
     WHERE id = target_column;
    SELECT is_locked INTO locked
      FROM gradebook.course_gradebook_locks
     WHERE course_id = target_course;

    IF COALESCE(locked, FALSE)
       AND COALESCE(current_setting('app.emergency_unlock', TRUE), 'off') <> 'on' THEN
        RAISE EXCEPTION 'GRADEBOOK_LOCKED' USING ERRCODE = 'P0001';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_grades_respect_course_lock ON gradebook.grades;
CREATE TRIGGER trg_grades_respect_course_lock
    BEFORE INSERT OR UPDATE OR DELETE ON gradebook.grades
    FOR EACH ROW EXECUTE FUNCTION gradebook.enforce_course_gradebook_lock();
