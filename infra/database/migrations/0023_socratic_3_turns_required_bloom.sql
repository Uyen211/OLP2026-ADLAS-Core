-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

BEGIN;

ALTER TABLE learning.socratic_exercises
    ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(20) NOT NULL DEFAULT 'APPLY',
    ADD COLUMN IF NOT EXISTS is_required BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE learning.socratic_turns
    DROP CONSTRAINT IF EXISTS socratic_turns_turn_index_check;

ALTER TABLE learning.socratic_turns
    ADD CONSTRAINT socratic_turns_turn_index_check CHECK (turn_index BETWEEN 1 AND 3);

COMMIT;
