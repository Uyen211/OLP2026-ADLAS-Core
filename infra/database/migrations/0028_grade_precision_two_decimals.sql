-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

-- Widen final and calculation run score columns from Numeric(4, 1) to Numeric(5, 2)
-- so all calculated and finalized course grades persist with 2 decimal places.

ALTER TABLE gradebook.course_final_grades
    ALTER COLUMN process_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN final_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN total_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN system_total_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN official_total_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN assignments_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN attendance_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN midterm_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN final_category_score_10 TYPE NUMERIC(5, 2);

ALTER TABLE gradebook.grade_calculation_runs
    ALTER COLUMN process_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN final_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN total_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN system_total_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN official_total_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN assignments_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN attendance_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN midterm_score_10 TYPE NUMERIC(5, 2),
    ALTER COLUMN final_category_score_10 TYPE NUMERIC(5, 2);
