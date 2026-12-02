-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

ALTER TABLE examination.quizzes
    ADD COLUMN IF NOT EXISTS passcode_encrypted TEXT;

ALTER TABLE assessment.assignments
    ADD COLUMN IF NOT EXISTS weight_percent NUMERIC(5, 2);
