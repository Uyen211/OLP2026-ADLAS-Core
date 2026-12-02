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

-- Gradebook publication, emergency unlock workflow, and database-level lock guard.
BEGIN;

DO $$
BEGIN
    IF to_regclass('gradebook.course_gradebook_locks') IS NULL
       OR to_regclass('gradebook.gradebook_groups') IS NULL
       OR to_regclass('gradebook.gradebook_columns') IS NULL
       OR to_regclass('gradebook.grades') IS NULL
       OR to_regclass('gradebook.course_final_grades') IS NULL
       OR to_regclass('gradebook.course_gradebook_versions') IS NULL
       OR to_regclass('course.course_enrollments') IS NULL
       OR to_regclass('course.course_groups') IS NULL
       OR to_regclass('course.course_group_members') IS NULL THEN
        RAISE EXCEPTION 'Migration 16 requires the complete Gradebook schema from migrations 09 and 14';
    END IF;
END;
$$;

ALTER TABLE gradebook.course_gradebook_locks
    ADD COLUMN IF NOT EXISTS unlock_expires_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS gradebook.gradebook_unlock_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    requester_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    approver_id UUID NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    decision_reason TEXT NULL,
    reference_code VARCHAR(120) NOT NULL,
    request_reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at TIMESTAMPTZ NULL,
    expires_at TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS ix_gradebook_unlock_pending
    ON gradebook.gradebook_unlock_requests(status, created_at)
    WHERE status = 'PENDING';
CREATE UNIQUE INDEX IF NOT EXISTS uq_gradebook_unlock_pending_course
    ON gradebook.gradebook_unlock_requests(course_id)
    WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS ix_gradebook_unlock_course
    ON gradebook.gradebook_unlock_requests(course_id, created_at DESC);

CREATE OR REPLACE FUNCTION gradebook.reject_locked_course_writes()
RETURNS TRIGGER AS $$
DECLARE
    row_data JSONB;
    target_course_id UUID;
    is_effectively_locked BOOLEAN;
BEGIN
    IF TG_OP = 'DELETE' THEN
        row_data := TO_JSONB(OLD);
    ELSE
        row_data := TO_JSONB(NEW);
    END IF;

    IF TG_TABLE_NAME = 'grades' THEN
        SELECT c.course_id INTO target_course_id
        FROM gradebook.gradebook_columns c
        WHERE c.id = (row_data->>'column_id')::UUID;
    ELSIF TG_TABLE_SCHEMA = 'course' AND TG_TABLE_NAME = 'course_group_members' THEN
        SELECT g.course_id INTO target_course_id
        FROM course.course_groups g
        WHERE g.id = (row_data->>'group_id')::UUID;
    ELSE
        target_course_id := NULLIF(row_data->>'course_id', '')::UUID;
    END IF;

    IF target_course_id IS NULL THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
    END IF;

    SELECT COALESCE(l.is_locked, FALSE)
           OR (l.unlock_expires_at IS NOT NULL AND l.unlock_expires_at <= NOW())
      INTO is_effectively_locked
      FROM (SELECT target_course_id AS course_id) target
      LEFT JOIN gradebook.course_gradebook_locks l ON l.course_id = target.course_id;

    IF COALESCE(is_effectively_locked, FALSE) THEN
        RAISE EXCEPTION 'Gradebook is locked for course %', target_course_id
            USING ERRCODE = '55000', CONSTRAINT = 'gradebook_course_locked';
    END IF;

    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'gradebook_groups', 'gradebook_columns', 'grades',
        'course_final_grades', 'course_gradebook_versions'
    ] LOOP
        EXECUTE FORMAT('DROP TRIGGER IF EXISTS trg_guard_lock_%I ON gradebook.%I', table_name, table_name);
        EXECUTE FORMAT(
            'CREATE TRIGGER trg_guard_lock_%I BEFORE INSERT OR UPDATE OR DELETE ON gradebook.%I '
            'FOR EACH ROW EXECUTE FUNCTION gradebook.reject_locked_course_writes()',
            table_name, table_name
        );
    END LOOP;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_locked_gradebook_roster ON course.course_enrollments;
CREATE TRIGGER trg_guard_locked_gradebook_roster
BEFORE INSERT OR UPDATE OR DELETE ON course.course_enrollments
FOR EACH ROW EXECUTE FUNCTION gradebook.reject_locked_course_writes();

DROP TRIGGER IF EXISTS trg_guard_locked_gradebook_groups ON course.course_groups;
CREATE TRIGGER trg_guard_locked_gradebook_groups
BEFORE INSERT OR UPDATE OR DELETE ON course.course_groups
FOR EACH ROW EXECUTE FUNCTION gradebook.reject_locked_course_writes();

DROP TRIGGER IF EXISTS trg_guard_locked_gradebook_group_members ON course.course_group_members;
CREATE TRIGGER trg_guard_locked_gradebook_group_members
BEFORE INSERT OR UPDATE OR DELETE ON course.course_group_members
FOR EACH ROW EXECUTE FUNCTION gradebook.reject_locked_course_writes();

COMMIT;
