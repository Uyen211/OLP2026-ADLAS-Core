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

-- B1 dataset alignment:
--   * add the missing learning checkpoint state table;
--   * create the canonical attendance.* namespace;
--   * backfill legacy learning.attendance_* rows without changing UUIDs;
--   * expose temporary compatibility views for readers during B7 cutover.
-- This migration is additive and safe to replay through the migration runner.

CREATE SCHEMA IF NOT EXISTS attendance;

CREATE TABLE IF NOT EXISTS learning.student_checkpoint_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    checkpoint_id UUID NOT NULL REFERENCES learning.material_checkpoints(id) ON DELETE CASCADE,
    selected_option VARCHAR(10),
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count > 0),
    passed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_checkpoint_attempt UNIQUE (user_id, checkpoint_id)
);

CREATE INDEX IF NOT EXISTS ix_student_checkpoint_attempt_checkpoint
    ON learning.student_checkpoint_attempts (checkpoint_id, user_id);

CREATE TABLE IF NOT EXISTS attendance.sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL,
    session_date DATE NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
    duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
    rotation_seconds INTEGER NOT NULL DEFAULT 30 CHECK (rotation_seconds > 0),
    opened_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    opened_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    voided_at TIMESTAMPTZ,
    version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_attendance_target_session_status
        CHECK (status IN ('SCHEDULED', 'ACTIVE', 'CLOSED', 'EXPIRED', 'CANCELLED', 'VOIDED'))
);

CREATE INDEX IF NOT EXISTS ix_attendance_target_sessions_course_time
    ON attendance.sessions (course_id, scheduled_at DESC);

CREATE TABLE IF NOT EXISTS attendance.session_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES attendance.sessions(id) ON DELETE CASCADE,
    generation INTEGER NOT NULL CHECK (generation > 0),
    qr_token_hash VARCHAR(64) NOT NULL CHECK (qr_token_hash ~ '^[0-9a-f]{64}$'),
    pin_hmac VARCHAR(64) NOT NULL CHECK (pin_hmac ~ '^[0-9a-f]{64}$'),
    valid_from TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attendance_target_token_generation UNIQUE (session_id, generation),
    CONSTRAINT chk_attendance_target_token_window CHECK (valid_until > valid_from)
);

CREATE INDEX IF NOT EXISTS ix_attendance_target_tokens_current
    ON attendance.session_tokens (session_id, valid_until DESC);

CREATE TABLE IF NOT EXISTS attendance.records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES attendance.sessions(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL,
    check_in_method VARCHAR(20) NOT NULL,
    token_generation INTEGER,
    checked_in_at TIMESTAMPTZ,
    updated_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attendance_target_record_session_student UNIQUE (session_id, student_id),
    CONSTRAINT chk_attendance_target_record_status CHECK
        (status IN ('PENDING', 'PRESENT', 'LATE', 'ABSENT_EXCUSED', 'ABSENT_UNEXCUSED', 'NOT_APPLICABLE')),
    CONSTRAINT chk_attendance_target_record_method CHECK (check_in_method IN ('QR', 'PIN', 'MANUAL'))
);

CREATE INDEX IF NOT EXISTS ix_attendance_target_records_session_status
    ON attendance.records (session_id, status);

CREATE TABLE IF NOT EXISTS attendance.leave_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES attendance.sessions(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    evidence_object_key TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    reviewed_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_attendance_leave_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_leave_active
    ON attendance.leave_requests (session_id, student_id)
    WHERE status IN ('PENDING', 'APPROVED');

CREATE TABLE IF NOT EXISTS attendance.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE RESTRICT,
    session_id UUID REFERENCES attendance.sessions(id) ON DELETE RESTRICT,
    student_id UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    actor_id UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    old_value JSONB,
    new_value JSONB,
    source VARCHAR(30) NOT NULL,
    note TEXT,
    correlation_id VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_attendance_target_audit_session_time
    ON attendance.audit_logs (course_id, session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_attendance_target_audit_student_time
    ON attendance.audit_logs (course_id, student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS attendance.course_policies (
    course_id UUID PRIMARY KEY REFERENCES course.courses(id) ON DELETE CASCADE,
    count_excused_as_present BOOLEAN NOT NULL DEFAULT FALSE,
    late_policy JSONB NOT NULL DEFAULT '{}'::jsonb,
    exam_ban_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    absence_threshold_percent NUMERIC(5, 2) NOT NULL DEFAULT 20.00
        CHECK (absence_threshold_percent BETWEEN 0 AND 100),
    version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
    updated_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Backfill legacy sessions and tokens/records only when the old tables exist.
-- Dynamic SQL keeps the migration usable on a fresh DB where a legacy extension
-- may not have been installed, while preserving IDs on existing volumes.
DO $$
BEGIN
    IF to_regclass('learning.attendance_sessions') IS NOT NULL THEN
        INSERT INTO attendance.sessions
            (id, course_id, title, session_date, scheduled_at, status,
             duration_seconds, rotation_seconds, opened_by, opened_at,
             closed_at, created_at, updated_at)
        SELECT id, course_id, title, starts_at::date, starts_at,
               CASE status WHEN 'ACTIVE' THEN 'ACTIVE'
                           WHEN 'CLOSED' THEN 'CLOSED'
                           ELSE 'SCHEDULED' END,
               GREATEST(0, COALESCE(EXTRACT(EPOCH FROM (valid_until - starts_at))::integer, 0)),
               rotation_seconds, opened_by,
               CASE WHEN status IN ('ACTIVE', 'CLOSED') THEN starts_at END,
               closed_at, created_at, updated_at
        FROM learning.attendance_sessions
        ON CONFLICT (id) DO NOTHING;
    END IF;

    IF to_regclass('learning.attendance_session_tokens') IS NOT NULL THEN
        INSERT INTO attendance.session_tokens
            (id, session_id, generation, qr_token_hash, pin_hmac,
             valid_from, valid_until, created_at)
        SELECT id, session_id, generation, qr_token_hash, pin_hmac,
               valid_from, valid_until, created_at
        FROM learning.attendance_session_tokens
        ON CONFLICT (id) DO NOTHING;
    END IF;

    IF to_regclass('learning.attendance_records') IS NOT NULL THEN
        INSERT INTO attendance.records
            (id, session_id, student_id, status, check_in_method,
             token_generation, checked_in_at, updated_by, created_at, updated_at)
        SELECT id, session_id, student_id, status, check_in_method,
               token_generation, checked_in_at, updated_by,
               COALESCE(checked_in_at, NOW()), updated_at
        FROM learning.attendance_records
        ON CONFLICT (id) DO NOTHING;
    END IF;

    IF to_regclass('learning.attendance_audit_logs') IS NOT NULL THEN
        INSERT INTO attendance.audit_logs
            (id, course_id, session_id, student_id, actor_id, action,
             old_value, new_value, source, note, created_at)
        SELECT id, course_id, session_id, student_id, actor_id,
               'LEGACY_' || source,
               jsonb_build_object('status', old_status),
               jsonb_build_object('status', new_status),
               source, reason, created_at
        FROM learning.attendance_audit_logs
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

-- Compatibility views are read-only by default; B7 will move all writers first.
CREATE OR REPLACE VIEW learning.attendance_sessions_target AS
    SELECT * FROM attendance.sessions;
CREATE OR REPLACE VIEW learning.attendance_session_tokens_target AS
    SELECT * FROM attendance.session_tokens;
CREATE OR REPLACE VIEW learning.attendance_records_target AS
    SELECT * FROM attendance.records;

COMMENT ON TABLE attendance.sessions IS
    'Canonical attendance session state. learning.attendance_sessions is legacy during B7 cutover.';
COMMENT ON TABLE attendance.audit_logs IS
    'Append-only attendance audit trail; records are retained when a session is voided.';
