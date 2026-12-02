-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

ALTER TABLE gradebook.gradebook_columns
    ALTER COLUMN is_muted SET DEFAULT FALSE;

UPDATE gradebook.gradebook_columns
SET is_muted = FALSE
WHERE is_muted IS TRUE;
