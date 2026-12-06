-- A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core | Framework: EBAF
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.0
-- @author    TLU-TNU (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
-- This software is open-source under the MIT License for unrestricted educational reuse.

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
