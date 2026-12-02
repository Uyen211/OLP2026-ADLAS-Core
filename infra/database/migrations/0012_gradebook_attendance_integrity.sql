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

ALTER TABLE gradebook.gradebook_groups
    ADD CONSTRAINT fk_gradebook_group_course_category
    FOREIGN KEY (course_id, category_key)
    REFERENCES gradebook.course_gradebook_categories (course_id, category_key);

CREATE FUNCTION attendance.reject_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Attendance audit records are append-only' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TRIGGER trg_attendance_audit_immutable
    BEFORE UPDATE OR DELETE ON attendance.audit_logs
    FOR EACH ROW EXECUTE FUNCTION attendance.reject_audit_mutation();
