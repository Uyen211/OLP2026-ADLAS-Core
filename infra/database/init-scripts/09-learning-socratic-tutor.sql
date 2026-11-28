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
