-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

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
