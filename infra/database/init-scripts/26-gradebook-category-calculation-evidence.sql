-- ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core | Framework: EBAF
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.0
-- @author    ADLAS Team (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
-- This software is open-source under the MIT License for unrestricted educational reuse.

ALTER TABLE gradebook.course_final_grades
    ADD COLUMN IF NOT EXISTS category_scores JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE gradebook.grade_calculation_runs
    ADD COLUMN IF NOT EXISTS category_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN gradebook.course_final_grades.category_scores IS
    'Current four-category scores (assignments, attendance, final, midterm); null values indicate missing evidence.';
COMMENT ON COLUMN gradebook.grade_calculation_runs.category_breakdown IS
    'Immutable category weights, scores, and course contributions used for this calculation run.';
