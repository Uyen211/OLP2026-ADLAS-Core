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

-- Persist submission summaries by immutable submission version and support one
-- private Viva session per member of a shared group submission.

CREATE TABLE IF NOT EXISTS assessment.submission_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES assessment.assignment_submissions(id) ON DELETE CASCADE,
    submission_version INTEGER NOT NULL CHECK (submission_version > 0),
    input_digest_sha256 VARCHAR(64) NOT NULL
        CHECK (input_digest_sha256 ~ '^[0-9a-f]{64}$'),
    summary_text TEXT,
    provider_model VARCHAR(120),
    prompt_version VARCHAR(60) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    error_code VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_submission_summary_version UNIQUE (submission_id, submission_version),
    CONSTRAINT chk_submission_summary_status
        CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED', 'HUMAN_REVIEW')),
    CONSTRAINT chk_submission_summary_result
        CHECK ((status = 'COMPLETED' AND summary_text IS NOT NULL)
            OR status <> 'COMPLETED')
);

CREATE INDEX IF NOT EXISTS ix_submission_summaries_digest
    ON assessment.submission_summaries (submission_id, input_digest_sha256);

CREATE TABLE IF NOT EXISTS assessment.viva_member_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES assessment.assignment_submissions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    summary_id UUID REFERENCES assessment.submission_summaries(id) ON DELETE SET NULL,
    submission_version INTEGER NOT NULL CHECK (submission_version > 0),
    question_count INTEGER NOT NULL CHECK (question_count > 0 AND question_count <= 10),
    questions_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    provider_model VARCHAR(120),
    prompt_version VARCHAR(60),
    started_at TIMESTAMPTZ,
    deadline_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    sealed_at TIMESTAMPTZ,
    evidence_checksum VARCHAR(64),
    violation_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_viva_member_submission UNIQUE (submission_id, student_id),
    CONSTRAINT chk_viva_member_status
        CHECK (status IN ('PENDING', 'GENERATING', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED', 'FAILED')),
    CONSTRAINT chk_viva_member_deadline
        CHECK (deadline_at IS NULL OR started_at IS NULL OR deadline_at >= started_at)
);

CREATE INDEX IF NOT EXISTS ix_viva_member_student_status
    ON assessment.viva_member_sessions (student_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_viva_member_submission_status
    ON assessment.viva_member_sessions (submission_id, status);

COMMENT ON TABLE assessment.submission_summaries IS
    'AI summary persisted per submission version and source digest for reuse by Viva and rubric grading.';
COMMENT ON TABLE assessment.viva_member_sessions IS
    'Private Viva question and answer state for one student on a shared or individual submission.';
