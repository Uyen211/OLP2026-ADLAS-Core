-- Preserve teacher-awarded essay points so result views and regrades use the same score.
ALTER TABLE examination.quiz_submissions
    ADD COLUMN IF NOT EXISTS manual_scores JSONB NOT NULL DEFAULT '{}'::jsonb;
