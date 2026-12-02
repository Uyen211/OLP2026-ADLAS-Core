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

-- Serialize even direct SQL gradebook writes with lock/unlock transactions.
-- Application write paths use the same key before taking row locks.
BEGIN;

DO $$
BEGIN
    IF to_regclass('gradebook.gradebook_unlock_requests') IS NULL
       OR to_regclass('gradebook.course_gradebook_locks') IS NULL
       OR to_regclass('gradebook.gradebook_groups') IS NULL
       OR to_regclass('gradebook.gradebook_columns') IS NULL
       OR to_regclass('gradebook.grades') IS NULL
       OR to_regclass('gradebook.course_final_grades') IS NULL
       OR to_regclass('gradebook.course_gradebook_versions') IS NULL THEN
        RAISE EXCEPTION 'Migration 17 requires migration 16 and the Gradebook schema from migrations 09 and 14';
    END IF;
END;
$$;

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

    PERFORM pg_advisory_xact_lock(
        hashtextextended('gradebook-final-lock:' || target_course_id::TEXT, 0)
    );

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

-- Earlier bootstrap and migration 09 both installed grade-only guards with
-- independent bypass settings and error semantics. The new guard covers this
-- table as well and must be the sole source of lock/temporary-unlock semantics.
DROP TRIGGER IF EXISTS trg_prevent_locked_grade_mutation ON gradebook.grades;
DROP TRIGGER IF EXISTS trg_grades_respect_course_lock ON gradebook.grades;

COMMIT;
