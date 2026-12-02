-- Add late-entry configuration while keeping legacy columns readable during rollout.
ALTER TABLE examination.quizzes
    ADD COLUMN IF NOT EXISTS late_entry_minutes INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS late_entry_policy VARCHAR(30) NOT NULL DEFAULT 'SHRINK_TO_CLOSE';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_quiz_late_entry_minutes') THEN
        ALTER TABLE examination.quizzes
            ADD CONSTRAINT chk_quiz_late_entry_minutes CHECK (late_entry_minutes BETWEEN 0 AND 120);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_quiz_late_entry_policy') THEN
        ALTER TABLE examination.quizzes
            ADD CONSTRAINT chk_quiz_late_entry_policy
            CHECK (late_entry_policy IN ('SHRINK_TO_CLOSE', 'FULL_DURATION'));
    END IF;
END $$;

COMMENT ON COLUMN examination.quizzes.late_entry_minutes IS
    'Extra minutes after available_until during which a new attempt may start.';
COMMENT ON COLUMN examination.quizzes.late_entry_policy IS
    'SHRINK_TO_CLOSE ends at the configured close plus late-entry grace; FULL_DURATION grants the full time limit.';
