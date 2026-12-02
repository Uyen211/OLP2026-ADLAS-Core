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

-- Create rotating QR/PIN attendance and append-only exam activity evidence.

CREATE TABLE IF NOT EXISTS learning.attendance_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    starts_at TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ,
    rotation_seconds INTEGER NOT NULL DEFAULT 30 CHECK (rotation_seconds > 0),
    opened_by UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_attendance_session_status CHECK (status IN ('SCHEDULED', 'ACTIVE', 'CLOSED')),
    CONSTRAINT chk_attendance_session_window
        CHECK (valid_until IS NULL OR valid_until > starts_at)
);

CREATE INDEX IF NOT EXISTS ix_attendance_sessions_course_start
    ON learning.attendance_sessions (course_id, starts_at DESC);

CREATE TABLE IF NOT EXISTS learning.attendance_session_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES learning.attendance_sessions(id) ON DELETE CASCADE,
    generation INTEGER NOT NULL CHECK (generation > 0),
    qr_token_hash VARCHAR(64) NOT NULL CHECK (qr_token_hash ~ '^[0-9a-f]{64}$'),
    pin_hmac VARCHAR(64) NOT NULL CHECK (pin_hmac ~ '^[0-9a-f]{64}$'),
    valid_from TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attendance_token_generation UNIQUE (session_id, generation),
    CONSTRAINT uq_attendance_token_id_session_generation UNIQUE (id, session_id, generation),
    CONSTRAINT chk_attendance_token_window CHECK (valid_until > valid_from)
);

CREATE INDEX IF NOT EXISTS ix_attendance_session_tokens_current
    ON learning.attendance_session_tokens (session_id, valid_until DESC);

CREATE TABLE IF NOT EXISTS learning.attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES learning.attendance_sessions(id) ON DELETE RESTRICT,
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL,
    check_in_method VARCHAR(20) NOT NULL,
    token_generation INTEGER,
    checked_in_at TIMESTAMPTZ,
    updated_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attendance_record_session_student UNIQUE (session_id, student_id),
    CONSTRAINT chk_attendance_record_status
        CHECK (status IN ('PRESENT', 'LATE', 'ABSENT_UNEXCUSED', 'ABSENT_EXCUSED')),
    CONSTRAINT chk_attendance_record_method CHECK (check_in_method IN ('QR', 'PIN', 'MANUAL')),
    CONSTRAINT chk_attendance_record_generation
        CHECK ((check_in_method = 'MANUAL' AND token_generation IS NULL)
            OR (check_in_method IN ('QR', 'PIN') AND token_generation IS NOT NULL))
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_attendance_record_token_generation') THEN
        ALTER TABLE learning.attendance_records
            ADD CONSTRAINT fk_attendance_record_token_generation
            FOREIGN KEY (session_id, token_generation)
            REFERENCES learning.attendance_session_tokens (session_id, generation)
            ON DELETE RESTRICT;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_attendance_records_course_student
    ON learning.attendance_records (course_id, student_id, checked_in_at DESC);
CREATE INDEX IF NOT EXISTS ix_attendance_records_session_status
    ON learning.attendance_records (session_id, status);

CREATE TABLE IF NOT EXISTS learning.attendance_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE RESTRICT,
    session_id UUID NOT NULL REFERENCES learning.attendance_sessions(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    old_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    source VARCHAR(30) NOT NULL,
    actor_id UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_attendance_audit_student_time
    ON learning.attendance_audit_logs (course_id, student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS examination.attempt_activity_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_submission_id UUID NOT NULL REFERENCES examination.quiz_submissions(id) ON DELETE CASCADE,
    sequence_no INTEGER NOT NULL CHECK (sequence_no > 0),
    event_type VARCHAR(30) NOT NULL,
    actor_id UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reason TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT uq_attempt_activity_sequence UNIQUE (quiz_submission_id, sequence_no),
    CONSTRAINT chk_attempt_activity_type
        CHECK (event_type IN ('STARTED', 'AUTOSAVED', 'VIOLATION', 'FORCE_STOPPED', 'SUBMITTED'))
);

CREATE INDEX IF NOT EXISTS ix_attempt_activity_timeline
    ON examination.attempt_activity_events (quiz_submission_id, occurred_at, sequence_no);

COMMENT ON TABLE learning.attendance_session_tokens IS
    'Random QR tokens are stored as SHA-256 digests; low-entropy PINs are stored as keyed HMAC digests using a server-held pepper. Raw credentials are returned once to the instructor UI.';
COMMENT ON TABLE examination.attempt_activity_events IS
    'Append-only server timeline for exam start, autosave, violations, force stop and submit.';
