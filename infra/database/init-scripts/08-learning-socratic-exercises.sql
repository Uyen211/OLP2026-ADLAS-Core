-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

BEGIN;

CREATE TABLE IF NOT EXISTS learning.socratic_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    material_id UUID NOT NULL REFERENCES learning.learning_materials(id) ON DELETE CASCADE,
    section_index INTEGER NOT NULL CHECK (section_index >= 1),
    lo_id UUID REFERENCES course.learning_objectives(id) ON DELETE SET NULL,
    bloom_level VARCHAR(20) NOT NULL DEFAULT 'APPLY',
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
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
    turn_index INTEGER NOT NULL CHECK (turn_index BETWEEN 1 AND 3),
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
