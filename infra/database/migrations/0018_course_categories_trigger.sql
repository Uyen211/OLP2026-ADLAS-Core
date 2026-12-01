-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

DROP TRIGGER IF EXISTS trg_course_ensure_grade_categories ON course.courses;
CREATE TRIGGER trg_course_ensure_grade_categories
    AFTER INSERT ON course.courses
    FOR EACH ROW
    EXECUTE FUNCTION gradebook.ensure_course_grade_categories();
