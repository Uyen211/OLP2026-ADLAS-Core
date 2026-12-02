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

-- Match T2-P-M5-01 category order for existing and newly created courses.
UPDATE gradebook.course_gradebook_categories
SET display_order = CASE category_key WHEN 'midterm' THEN 3 ELSE 4 END
WHERE (category_key = 'midterm' AND display_order <> 3)
   OR (category_key = 'final' AND display_order <> 4);

CREATE OR REPLACE FUNCTION gradebook.ensure_course_grade_categories()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO gradebook.course_gradebook_categories
        (course_id, category_key, display_order, weight_percent)
    VALUES (NEW.id, 'assignments', 1, 0), (NEW.id, 'attendance', 2, 0),
           (NEW.id, 'midterm', 3, 0), (NEW.id, 'final', 4, 0)
    ON CONFLICT (course_id, category_key) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
