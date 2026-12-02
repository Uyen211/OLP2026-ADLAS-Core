-- Room passcodes are credentials: retain the legacy column only for lazy migration.
ALTER TABLE examination.quizzes
    ADD COLUMN IF NOT EXISTS passcode_hash VARCHAR(160) NULL;

ALTER TABLE examination.quizzes
    ALTER COLUMN strict_mode_enabled SET DEFAULT TRUE;
