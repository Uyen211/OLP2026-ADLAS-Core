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

-- AI rubric suggestions are immutable proposal snapshots. Official grades remain in grades.
CREATE TABLE IF NOT EXISTS gradebook.ai_grading_suggestions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES assessment.assignment_submissions(id) ON DELETE CASCADE,
    assignment_id UUID NOT NULL REFERENCES assessment.assignments(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    submission_version INTEGER NOT NULL CHECK (submission_version > 0),
    rubric_id UUID REFERENCES assessment.rubrics(id) ON DELETE SET NULL,
    rubric_version INTEGER,
    evidence_status VARCHAR(20) NOT NULL DEFAULT 'HUMAN_REVIEW'
        CHECK (evidence_status IN ('SUFFICIENT', 'INSUFFICIENT', 'CONFLICTING', 'HUMAN_REVIEW')),
    status VARCHAR(20) NOT NULL DEFAULT 'PROCESSING'
        CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED', 'HUMAN_REVIEW', 'SUPERSEDED')),
    overall_summary TEXT,
    criteria_proposals JSONB NOT NULL DEFAULT '[]'::jsonb,
    input_digest_sha256 CHAR(64) NOT NULL,
    provider_model VARCHAR(100),
    prompt_version VARCHAR(40) NOT NULL DEFAULT 'rubric-proposal-v1',
    version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
    base_grade_version INTEGER NOT NULL DEFAULT 0 CHECK (base_grade_version >= 0),
    requested_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_ai_grading_suggestions_submission_created
    ON gradebook.ai_grading_suggestions (submission_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_ai_grading_suggestions_course_status
    ON gradebook.ai_grading_suggestions (course_id, status, created_at DESC);

COMMENT ON TABLE gradebook.ai_grading_suggestions IS
    'Versioned AI rubric proposals. This table is never a source of official grades.';
