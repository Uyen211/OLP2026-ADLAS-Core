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

-- ============================================================================
-- Migration 06: Learning Checkpoint Extensions & Student Attempt Tracking
-- ============================================================================

-- 1. Extend learning.material_checkpoints with countdown & rewind settings
ALTER TABLE learning.material_checkpoints
    ADD COLUMN IF NOT EXISTS time_limit_seconds INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN IF NOT EXISTS rewind_seconds INTEGER NOT NULL DEFAULT 15;

-- 2. Track student attempts and pass status per checkpoint
CREATE TABLE IF NOT EXISTS learning.student_checkpoint_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    checkpoint_id UUID NOT NULL REFERENCES learning.material_checkpoints(id) ON DELETE CASCADE,
    selected_option VARCHAR(10),
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    attempt_count INTEGER NOT NULL DEFAULT 1,
    passed_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_checkpoint_attempt UNIQUE (user_id, checkpoint_id)
);

CREATE INDEX IF NOT EXISTS idx_student_checkpoint_user
    ON learning.student_checkpoint_attempts(user_id, checkpoint_id);

-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

-- ============================================================================
-- Migration 07: AI Section Extraction Cache & Bloom/Citation on Checkpoints
-- Task: T2-I-M2-04
-- ============================================================================

-- 1. Add JSONB sections_cache to learning.learning_materials (Option 1B)
ALTER TABLE learning.learning_materials
    ADD COLUMN IF NOT EXISTS sections_cache JSONB;

-- 2. Add bloom_level and source_citation to learning.material_checkpoints (Option 2A)
ALTER TABLE learning.material_checkpoints
    ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(20),
    ADD COLUMN IF NOT EXISTS source_citation TEXT;

ALTER TABLE learning.material_checkpoints
    ALTER COLUMN expected_concept DROP NOT NULL;


-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

BEGIN;

CREATE TABLE IF NOT EXISTS learning.socratic_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    material_id UUID NOT NULL REFERENCES learning.learning_materials(id) ON DELETE CASCADE,
    section_index INTEGER NOT NULL CHECK (section_index >= 1),
    lo_id UUID REFERENCES course.learning_objectives(id) ON DELETE SET NULL,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    question_text TEXT NOT NULL,
    criteria JSONB NOT NULL,
    created_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    CONSTRAINT chk_socratic_exercise_active_lo CHECK (archived_at IS NOT NULL OR lo_id IS NOT NULL),
    CONSTRAINT chk_socratic_exercise_criteria CHECK (
        CASE WHEN jsonb_typeof(criteria) = 'array' THEN jsonb_array_length(criteria) BETWEEN 2 AND 3
             ELSE FALSE END
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_socratic_exercise_active_position
    ON learning.socratic_exercises (material_id, section_index) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_socratic_exercise_material
    ON learning.socratic_exercises (material_id);
CREATE INDEX IF NOT EXISTS ix_socratic_exercise_lo
    ON learning.socratic_exercises (lo_id) WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS learning.socratic_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    material_id UUID NOT NULL REFERENCES learning.learning_materials(id) ON DELETE CASCADE,
    section_index INTEGER NOT NULL CHECK (section_index >= 1),
    exercise_id UUID REFERENCES learning.socratic_exercises(id) ON DELETE CASCADE,
    exercise_revision INTEGER,
    source_revision VARCHAR(64) NOT NULL,
    mode VARCHAR(20) NOT NULL,
    prompt_snapshot JSONB NOT NULL CHECK (jsonb_typeof(prompt_snapshot) = 'object'),
    state VARCHAR(24) NOT NULL DEFAULT 'AWAITING_INITIAL',
    confidence_level VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    CONSTRAINT chk_socratic_session_mode CHECK (
        (mode = 'ASSIGNED' AND exercise_id IS NOT NULL AND exercise_revision IS NOT NULL AND exercise_revision >= 1)
        OR (mode = 'SELECTED_TEXT' AND exercise_id IS NULL AND exercise_revision IS NULL)
    ),
    CONSTRAINT chk_socratic_session_state CHECK (
        state IN ('AWAITING_INITIAL', 'FEEDBACK_PENDING', 'AWAITING_FOLLOW_UP', 'CLOSED')
    ),
    CONSTRAINT chk_socratic_session_closed CHECK (
        (state = 'CLOSED') = (closed_at IS NOT NULL)
        AND (closed_at IS NULL OR closed_at >= created_at)
    ),
    CONSTRAINT chk_socratic_session_confidence CHECK (
        confidence_level IS NULL OR (
            state = 'CLOSED' AND confidence_level IN ('GUESSING', 'FAIRLY_CONFIDENT', 'VERY_CONFIDENT')
        )
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_socratic_session_assigned
    ON learning.socratic_sessions (exercise_id, user_id) WHERE mode = 'ASSIGNED';
CREATE UNIQUE INDEX IF NOT EXISTS uq_socratic_session_open_selection
    ON learning.socratic_sessions (user_id, material_id, section_index)
    WHERE mode = 'SELECTED_TEXT' AND closed_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_socratic_session_user_created
    ON learning.socratic_sessions (user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_socratic_session_material
    ON learning.socratic_sessions (material_id);
CREATE INDEX IF NOT EXISTS ix_socratic_session_exercise
    ON learning.socratic_sessions (exercise_id);

CREATE TABLE IF NOT EXISTS learning.socratic_turns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES learning.socratic_sessions(id) ON DELETE RESTRICT,
    turn_index INTEGER NOT NULL CHECK (turn_index BETWEEN 1 AND 2),
    request_id UUID NOT NULL,
    student_message TEXT NOT NULL CHECK (length(btrim(student_message)) >= 1 AND length(student_message) <= 1500),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    response_text TEXT,
    criterion_observations JSONB,
    feedback_status VARCHAR(12) NOT NULL DEFAULT 'pending',
    feedback_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    CONSTRAINT uq_socratic_turn_position UNIQUE (session_id, turn_index),
    CONSTRAINT uq_socratic_turn_request UNIQUE (session_id, request_id),
    CONSTRAINT chk_socratic_turn_feedback CHECK (
        (feedback_status = 'pending' AND responded_at IS NULL AND response_text IS NULL)
        OR (
            feedback_status IN ('ready', 'unavailable')
            AND responded_at IS NOT NULL AND responded_at >= submitted_at AND response_text IS NOT NULL
        )
    )
);

COMMIT;

-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

ALTER TABLE examination.quiz_submissions ADD COLUMN IF NOT EXISTS tutor_security_mode text;

UPDATE examination.quiz_submissions AS s
SET tutor_security_mode = q.security_mode,
    expires_at = coalesce(s.expires_at, q.available_until)
FROM examination.quizzes AS q
WHERE q.id = s.quiz_id AND s.status = 'IN_PROGRESS' AND s.tutor_security_mode IS NULL;

CREATE TABLE IF NOT EXISTS examination.tutor_epochs (
    user_id uuid PRIMARY KEY REFERENCES identity.users(id) ON DELETE CASCADE,
    epoch bigint NOT NULL
);

CREATE TABLE IF NOT EXISTS examination.tutor_access_audit (
    actor_id uuid NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    operation text NOT NULL,
    request_id uuid NOT NULL,
    submission_id uuid NOT NULL REFERENCES examination.quiz_submissions(id) ON DELETE CASCADE,
    PRIMARY KEY (actor_id, operation, request_id)
);

CREATE TABLE IF NOT EXISTS learning.tutor_conversations (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    course_id uuid NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS learning.tutor_turns (
    conversation_id uuid NOT NULL REFERENCES learning.tutor_conversations(id) ON DELETE CASCADE,
    request_id uuid NOT NULL,
    question text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    status text NOT NULL CHECK (status IN ('pending', 'ready', 'unavailable', 'interrupted')),
    answer jsonb,
    dependencies jsonb NOT NULL DEFAULT '[]',
    PRIMARY KEY (conversation_id, request_id)
);

CREATE TABLE IF NOT EXISTS learning.tutor_requests (
    user_id uuid NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    request_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, request_id)
);

CREATE INDEX IF NOT EXISTS ix_tutor_requests_user_time ON learning.tutor_requests(user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_document_chunks_tutor_material ON learning.document_chunks(material_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_document_chunks_tutor_revision
    ON learning.document_chunks (material_id, (metadata->>'tutor_revision'), chunk_index)
    WHERE metadata ? 'tutor_revision';

CREATE TABLE IF NOT EXISTS learning.tutor_index_jobs (
    material_id uuid PRIMARY KEY REFERENCES learning.learning_materials(id) ON DELETE CASCADE,
    file_url text NOT NULL,
    next_check timestamptz NOT NULL DEFAULT now(),
    lease_until timestamptz NOT NULL DEFAULT now(),
    failures integer NOT NULL DEFAULT 0
);
