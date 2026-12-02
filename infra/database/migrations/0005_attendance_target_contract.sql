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

-- B7 attendance cutover compatibility columns. The API now writes canonical
-- attendance.* tables while retaining stable field names in the public route.
ALTER TABLE attendance.sessions
    ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS valid_until TIMESTAMPTZ;
UPDATE attendance.sessions
SET starts_at = COALESCE(starts_at, scheduled_at),
    valid_until = COALESCE(valid_until, scheduled_at + make_interval(secs => duration_seconds))
WHERE starts_at IS NULL OR valid_until IS NULL;
ALTER TABLE attendance.sessions
    ALTER COLUMN starts_at SET NOT NULL,
    ALTER COLUMN valid_until SET NOT NULL;

ALTER TABLE attendance.records
    ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES course.courses(id) ON DELETE RESTRICT;
UPDATE attendance.records r
SET course_id = s.course_id
FROM attendance.sessions s
WHERE r.session_id = s.id AND r.course_id IS NULL;
ALTER TABLE attendance.records ALTER COLUMN course_id SET NOT NULL;

ALTER TABLE attendance.audit_logs
    ADD COLUMN IF NOT EXISTS old_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS new_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE attendance.audit_logs
    ALTER COLUMN action SET DEFAULT 'ATTENDANCE_CHANGED';

CREATE INDEX IF NOT EXISTS ix_attendance_records_course_student
    ON attendance.records (course_id, student_id, checked_in_at DESC);
