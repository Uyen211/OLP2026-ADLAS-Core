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

-- Separate course category weights from the weights of groups within each
-- category. The legacy conversion is guarded by its old constraint so replay
-- does not reinterpret already migrated values.
BEGIN;

CREATE TABLE IF NOT EXISTS gradebook.course_gradebook_categories (
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    category_key VARCHAR(20) NOT NULL,
    display_order SMALLINT NOT NULL,
    weight_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    version INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (course_id, category_key),
    CONSTRAINT chk_course_grade_category_key
        CHECK (category_key IN ('assignments', 'attendance', 'final', 'midterm')),
    CONSTRAINT chk_course_grade_category_weight
        CHECK (weight_percent BETWEEN 0 AND 100),
    CONSTRAINT chk_course_grade_category_order
        CHECK (display_order BETWEEN 1 AND 4)
);

CREATE OR REPLACE FUNCTION gradebook.ensure_course_grade_categories()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO gradebook.course_gradebook_categories
        (course_id, category_key, display_order, weight_percent)
    VALUES
        (NEW.id, 'assignments', 1, 0),
        (NEW.id, 'attendance', 2, 0),
        (NEW.id, 'final', 3, 0),
        (NEW.id, 'midterm', 4, 0)
    ON CONFLICT (course_id, category_key) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ensure_course_grade_categories ON course.courses;
CREATE TRIGGER trg_ensure_course_grade_categories
    AFTER INSERT ON course.courses
    FOR EACH ROW EXECUTE FUNCTION gradebook.ensure_course_grade_categories();

ALTER TABLE gradebook.gradebook_groups
    ALTER COLUMN weight_percent TYPE NUMERIC(5, 2)
        USING weight_percent::NUMERIC(5, 2),
    ALTER COLUMN category_scope SET DEFAULT 'assignments';

DO $$
DECLARE
    legacy_scope_constraint BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'gradebook.gradebook_groups'::regclass
          AND conname = 'chk_gradebook_group_scope'
          AND pg_get_constraintdef(oid) LIKE '%PROCESS%'
    ) INTO legacy_scope_constraint;

    IF legacy_scope_constraint THEN
        CREATE TEMP TABLE gradebook_group_legacy_weights ON COMMIT DROP AS
        SELECT id, course_id, group_name, weight_percent::NUMERIC AS old_weight,
               category_scope AS old_scope
        FROM gradebook.gradebook_groups;

        CREATE TEMP TABLE gradebook_group_category_map ON COMMIT DROP AS
        SELECT g.id,
               CASE
                 WHEN g.category_scope = 'FINAL'
                   OR lower(g.group_name) LIKE '%final%'
                   OR lower(g.group_name) LIKE '%cuối kỳ%'
                   OR lower(g.group_name) LIKE '%kết thúc học phần%' THEN 'final'
                 WHEN lower(g.group_name) LIKE '%attendance%'
                   OR lower(g.group_name) LIKE '%chuyên cần%'
                   OR EXISTS (
                       SELECT 1 FROM gradebook.gradebook_columns c
                       WHERE c.group_id = g.id
                         AND c.item_type IN ('ATTENDANCE', 'PROGRESS_ATTENDANCE')
                   ) THEN 'attendance'
                 WHEN lower(g.group_name) LIKE '%midterm%'
                   OR lower(g.group_name) LIKE '%giữa kỳ%' THEN 'midterm'
                 WHEN lower(g.group_name) LIKE '%assignment%'
                   OR lower(g.group_name) LIKE '%bài tập%'
                   OR lower(g.group_name) LIKE '%đồ án%'
                   OR lower(g.group_name) LIKE '%homework%'
                   OR EXISTS (
                       SELECT 1 FROM gradebook.gradebook_columns c
                       WHERE c.group_id = g.id AND c.item_type = 'ASSIGNMENT'
                   ) THEN 'assignments'
                 ELSE NULL
               END AS category_key
        FROM gradebook.gradebook_groups g;

        IF EXISTS (SELECT 1 FROM gradebook_group_category_map WHERE category_key IS NULL) THEN
            RAISE EXCEPTION 'Gradebook category migration stopped: one or more legacy groups need explicit category mapping.';
        END IF;

        ALTER TABLE gradebook.gradebook_groups
            DROP CONSTRAINT chk_gradebook_group_scope;

        INSERT INTO gradebook.course_gradebook_categories
            (course_id, category_key, display_order, weight_percent)
        SELECT courses.id, categories.category_key, categories.display_order,
               COALESCE(SUM(legacy.old_weight), 0)
        FROM course.courses courses
        CROSS JOIN (VALUES
            ('assignments', 1), ('attendance', 2), ('final', 3), ('midterm', 4)
        ) AS categories(category_key, display_order)
        LEFT JOIN gradebook.gradebook_groups groups ON groups.course_id = courses.id
        LEFT JOIN gradebook_group_legacy_weights legacy ON legacy.id = groups.id
        LEFT JOIN gradebook_group_category_map mapping ON mapping.id = groups.id
             AND mapping.category_key = categories.category_key
        WHERE groups.id IS NULL OR mapping.id IS NOT NULL
        GROUP BY courses.id, categories.category_key, categories.display_order
        ON CONFLICT (course_id, category_key) DO UPDATE
            SET display_order = EXCLUDED.display_order,
                weight_percent = EXCLUDED.weight_percent,
                version = gradebook.course_gradebook_categories.version + 1;

        UPDATE gradebook.gradebook_groups g
        SET category_scope = mapping.category_key,
            weight_percent = CASE
                WHEN totals.category_weight = 0 THEN 0
                ELSE ROUND(legacy.old_weight * 100 / totals.category_weight, 2)
            END,
            version = version + 1
        FROM gradebook_group_category_map mapping
        JOIN gradebook_group_legacy_weights legacy ON legacy.id = mapping.id
        JOIN (
            SELECT legacy.course_id, mapping.category_key,
                   SUM(legacy.old_weight) AS category_weight
            FROM gradebook_group_legacy_weights legacy
            JOIN gradebook_group_category_map mapping ON mapping.id = legacy.id
            GROUP BY legacy.course_id, mapping.category_key
        ) totals ON totals.course_id = legacy.course_id
               AND totals.category_key = mapping.category_key
        WHERE g.id = mapping.id;

        -- Correct two-decimal rounding on the last group so each category's
        -- internal group weights still total exactly 100%.
        WITH ranked AS (
            SELECT g.id, g.course_id, g.category_scope,
                   ROW_NUMBER() OVER (PARTITION BY g.course_id, g.category_scope ORDER BY g.id) AS rn,
                   COUNT(*) OVER (PARTITION BY g.course_id, g.category_scope) AS n
            FROM gradebook.gradebook_groups g
        ), totals AS (
            SELECT r.course_id, r.category_scope,
                   SUM(g.weight_percent) FILTER (WHERE r.rn < r.n) AS before_last,
                   MAX(g.id::TEXT) FILTER (WHERE r.rn = r.n) AS last_id
            FROM ranked r
            JOIN gradebook.gradebook_groups g ON g.id = r.id
            GROUP BY r.course_id, r.category_scope
        )
        UPDATE gradebook.gradebook_groups g
        SET weight_percent = 100 - COALESCE(t.before_last, 0)
        FROM totals t
        WHERE g.id::TEXT = t.last_id;

    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'gradebook.gradebook_groups'::regclass
          AND conname = 'chk_gradebook_group_scope'
    ) THEN
        ALTER TABLE gradebook.gradebook_groups
            ADD CONSTRAINT chk_gradebook_group_scope
            CHECK (category_scope IN ('assignments', 'attendance', 'final', 'midterm'));
    END IF;

    INSERT INTO gradebook.course_gradebook_categories
        (course_id, category_key, display_order, weight_percent)
    SELECT courses.id, categories.category_key, categories.display_order, 0
    FROM course.courses courses
    CROSS JOIN (VALUES
        ('assignments', 1), ('attendance', 2), ('final', 3), ('midterm', 4)
    ) AS categories(category_key, display_order)
    ON CONFLICT (course_id, category_key) DO NOTHING;
END $$;

COMMIT;
