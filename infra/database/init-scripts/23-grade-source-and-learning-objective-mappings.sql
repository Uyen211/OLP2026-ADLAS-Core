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

-- Add grade-source provenance, item-level category mapping, LO/Bloom links and
-- auditable Excel import batches without rewriting existing grade history.

ALTER TABLE assessment.assignments
    ADD COLUMN IF NOT EXISTS is_graded BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS grade_category VARCHAR(20);

ALTER TABLE assessment.assignment_milestones
    ADD COLUMN IF NOT EXISTS note TEXT,
    ADD COLUMN IF NOT EXISTS guide_artifact_key VARCHAR(500),
    ADD COLUMN IF NOT EXISTS grade_category VARCHAR(20),
    ADD COLUMN IF NOT EXISTS is_graded BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_assignment_grade_category') THEN
        ALTER TABLE assessment.assignments
            ADD CONSTRAINT chk_assignment_grade_category
            CHECK (grade_category IS NULL OR grade_category IN ('ASSIGNMENT', 'MIDTERM', 'FINAL', 'PRACTICE'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_milestone_grade_category') THEN
        ALTER TABLE assessment.assignment_milestones
            ADD CONSTRAINT chk_milestone_grade_category
            CHECK (grade_category IS NULL OR grade_category IN ('ASSIGNMENT', 'MIDTERM', 'FINAL'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS assessment.assignment_learning_objectives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES assessment.assignments(id) ON DELETE CASCADE,
    milestone_id UUID REFERENCES assessment.assignment_milestones(id) ON DELETE CASCADE,
    lo_id UUID NOT NULL REFERENCES course.learning_objectives(id) ON DELETE RESTRICT,
    allocation_percent NUMERIC(5, 2) CHECK (allocation_percent BETWEEN 0 AND 100),
    source VARCHAR(20) NOT NULL DEFAULT 'INSTRUCTOR',
    is_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_assignment_lo_source CHECK (source IN ('INSTRUCTOR', 'AI_SUGGESTED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_assignment_lo_without_milestone
    ON assessment.assignment_learning_objectives (assignment_id, lo_id)
    WHERE milestone_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_assignment_lo_with_milestone
    ON assessment.assignment_learning_objectives (assignment_id, milestone_id, lo_id)
    WHERE milestone_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS examination.question_learning_objectives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID NOT NULL REFERENCES examination.questions(id) ON DELETE CASCADE,
    lo_id UUID NOT NULL REFERENCES course.learning_objectives(id) ON DELETE RESTRICT,
    allocation_percent NUMERIC(5, 2) CHECK (allocation_percent BETWEEN 0 AND 100),
    source VARCHAR(20) NOT NULL DEFAULT 'INSTRUCTOR',
    is_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_question_learning_objective UNIQUE (question_id, lo_id),
    CONSTRAINT chk_question_lo_source CHECK (source IN ('INSTRUCTOR', 'AI_SUGGESTED'))
);

CREATE TABLE IF NOT EXISTS gradebook.grade_import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE RESTRICT,
    imported_by UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    template_version VARCHAR(40) NOT NULL,
    template_digest_sha256 VARCHAR(64) NOT NULL CHECK (template_digest_sha256 ~ '^[0-9a-f]{64}$'),
    upload_digest_sha256 VARCHAR(64) NOT NULL CHECK (upload_digest_sha256 ~ '^[0-9a-f]{64}$'),
    original_filename VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'UPLOADED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    validated_at TIMESTAMPTZ,
    committed_at TIMESTAMPTZ,
    CONSTRAINT chk_grade_import_batch_status
        CHECK (status IN ('UPLOADED', 'VALIDATED', 'COMMITTED', 'FAILED', 'CANCELLED'))
);

CREATE INDEX IF NOT EXISTS ix_grade_import_batches_course_created
    ON gradebook.grade_import_batches (course_id, created_at DESC);

CREATE TABLE IF NOT EXISTS gradebook.grade_import_rows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES gradebook.grade_import_batches(id) ON DELETE CASCADE,
    row_number INTEGER NOT NULL CHECK (row_number > 0),
    student_id UUID REFERENCES identity.users(id) ON DELETE RESTRICT,
    column_id UUID REFERENCES gradebook.gradebook_columns(id) ON DELETE RESTRICT,
    raw_values JSONB NOT NULL DEFAULT '{}'::jsonb,
    parsed_score NUMERIC(7, 2),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    validation_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
    committed_at TIMESTAMPTZ,
    CONSTRAINT uq_grade_import_batch_row UNIQUE (batch_id, row_number),
    CONSTRAINT chk_grade_import_row_status
        CHECK (status IN ('PENDING', 'VALID', 'INVALID', 'COMMITTED', 'SKIPPED')),
    CONSTRAINT chk_grade_import_row_score CHECK (parsed_score IS NULL OR parsed_score >= 0)
);

CREATE INDEX IF NOT EXISTS ix_grade_import_rows_batch_status
    ON gradebook.grade_import_rows (batch_id, status, row_number);

ALTER TABLE gradebook.grades
    ADD COLUMN IF NOT EXISTS source_type VARCHAR(20) NOT NULL DEFAULT 'LEGACY',
    ADD COLUMN IF NOT EXISTS source_ref UUID;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_grade_source_type') THEN
        ALTER TABLE gradebook.grades
            ADD CONSTRAINT chk_grade_source_type
            CHECK (source_type IN ('SYSTEM', 'MANUAL', 'IMPORT', 'LEGACY'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_grades_source_ref
    ON gradebook.grades (source_type, source_ref)
    WHERE source_ref IS NOT NULL;

CREATE OR REPLACE FUNCTION examination.reject_new_class_wide_regrade()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.regrade_scope <> 'SINGLE_STUDENT' THEN
        RAISE EXCEPTION 'Only single-student appeal decisions are supported'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reject_new_class_wide_regrade ON examination.quiz_regrades;
CREATE TRIGGER trg_reject_new_class_wide_regrade
    BEFORE INSERT ON examination.quiz_regrades
    FOR EACH ROW EXECUTE FUNCTION examination.reject_new_class_wide_regrade();

COMMENT ON COLUMN gradebook.grades.source_type IS
    'Grade origin: SYSTEM, MANUAL, IMPORT; LEGACY preserves provenance for pre-migration rows.';
