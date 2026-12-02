-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

CREATE TABLE IF NOT EXISTS learning.course_attendance_policies (
    course_id UUID PRIMARY KEY REFERENCES course.courses(id) ON DELETE CASCADE,
    count_excused_as_present BOOLEAN NOT NULL DEFAULT TRUE,
    exam_ban_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    absence_threshold_percent NUMERIC(5,2) NOT NULL DEFAULT 20,
    version INTEGER NOT NULL DEFAULT 1,
    updated_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_attendance_absence_threshold CHECK (absence_threshold_percent BETWEEN 0 AND 100)
);

INSERT INTO learning.course_attendance_policies(course_id)
SELECT id FROM course.courses ON CONFLICT (course_id) DO NOTHING;

CREATE OR REPLACE FUNCTION learning.ensure_course_attendance_policy()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO learning.course_attendance_policies(course_id) VALUES (NEW.id)
    ON CONFLICT (course_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ensure_course_attendance_policy ON course.courses;
CREATE TRIGGER trg_ensure_course_attendance_policy
    AFTER INSERT ON course.courses
    FOR EACH ROW EXECUTE FUNCTION learning.ensure_course_attendance_policy();
