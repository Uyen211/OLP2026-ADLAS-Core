-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

ALTER TABLE gradebook.course_final_grades
    ADD COLUMN IF NOT EXISTS category_scores JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE gradebook.grade_calculation_runs
    ADD COLUMN IF NOT EXISTS category_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN gradebook.course_final_grades.category_scores IS
    'Current four-category scores (assignments, attendance, final, midterm); null values indicate missing evidence.';
COMMENT ON COLUMN gradebook.grade_calculation_runs.category_breakdown IS
    'Immutable category weights, scores, and course contributions used for this calculation run.';
