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

DROP TRIGGER IF EXISTS trg_course_ensure_grade_categories ON course.courses;
CREATE TRIGGER trg_course_ensure_grade_categories
    AFTER INSERT ON course.courses
    FOR EACH ROW
    EXECUTE FUNCTION gradebook.ensure_course_grade_categories();
