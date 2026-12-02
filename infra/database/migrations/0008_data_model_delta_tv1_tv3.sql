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

-- Remaining additive data-model entities identified in the final TV1/TV3 review.
CREATE TABLE IF NOT EXISTS assessment.assignment_learning_objectives (
    assignment_id UUID NOT NULL REFERENCES assessment.assignments(id) ON DELETE CASCADE,
    milestone_id UUID NULL REFERENCES assessment.assignment_milestones(id) ON DELETE CASCADE,
    lo_id UUID NOT NULL REFERENCES course.learning_objectives(id) ON DELETE RESTRICT,
    contribution_weight NUMERIC(6,3) NOT NULL DEFAULT 1 CHECK (contribution_weight > 0),
    approved_at TIMESTAMPTZ,
    approved_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (assignment_id, milestone_id, lo_id)
);

CREATE TABLE IF NOT EXISTS examination.question_learning_objectives (
    question_id UUID NOT NULL REFERENCES examination.questions(id) ON DELETE CASCADE,
    lo_id UUID NOT NULL REFERENCES course.learning_objectives(id) ON DELETE RESTRICT,
    bloom_level VARCHAR(30),
    mapping_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (mapping_status IN ('PENDING','APPROVED','REJECTED')),
    suggested_by VARCHAR(30),
    approved_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (question_id, lo_id)
);

CREATE TABLE IF NOT EXISTS gradebook.grade_import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    template_version VARCHAR(40) NOT NULL,
    template_hash VARCHAR(64) NOT NULL,
    upload_digest_sha256 VARCHAR(64) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PREVIEW'
        CHECK (status IN ('PREVIEW','VALIDATED','COMMITTED','FAILED','CANCELLED')),
    committed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gradebook.grade_import_rows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id UUID NOT NULL REFERENCES gradebook.grade_import_batches(id) ON DELETE CASCADE,
    row_number INTEGER NOT NULL CHECK (row_number > 0),
    user_id UUID REFERENCES identity.users(id) ON DELETE RESTRICT,
    column_id UUID REFERENCES gradebook.gradebook_columns(id) ON DELETE RESTRICT,
    learner_key VARCHAR(120),
    parsed_value NUMERIC(8,2),
    validation_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
    committed_grade_id UUID REFERENCES gradebook.grades(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (batch_id, row_number, column_id)
);

CREATE TABLE IF NOT EXISTS identity.auth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    access_jti VARCHAR(160) NOT NULL UNIQUE,
    refresh_jti VARCHAR(160) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    ip_address VARCHAR(45),
    user_agent VARCHAR(255)
);

ALTER TABLE system.backup_history
    DROP CONSTRAINT IF EXISTS backup_history_status_check;
ALTER TABLE system.backup_history
    ADD CONSTRAINT backup_history_status_check
    CHECK (status IN ('PENDING','RUNNING','COMPLETED','FAILED','UNVERIFIED'));
UPDATE system.backup_history
SET status = 'UNVERIFIED'
WHERE status = 'COMPLETED'
  AND (storage_path IS NULL OR storage_path NOT LIKE 's3://adlas-backups/academic/%');

ALTER TABLE gradebook.grades
    ADD COLUMN IF NOT EXISTS submission_id UUID REFERENCES assessment.assignment_submissions(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ix_gradebook_grades_submission_id ON gradebook.grades (submission_id);

CREATE TABLE IF NOT EXISTS system.notification_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id UUID NOT NULL REFERENCES system.user_notifications(id) ON DELETE CASCADE,
    channel VARCHAR(20) NOT NULL CHECK (channel IN ('EMAIL')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING','SENT','FAILED','SKIPPED')),
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    last_error_code VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    delivered_at TIMESTAMPTZ,
    UNIQUE (notification_id, channel)
);
