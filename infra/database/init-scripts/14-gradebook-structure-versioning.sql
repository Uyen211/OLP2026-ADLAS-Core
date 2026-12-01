-- Gradebook may be configured in drafts; exact 100% is required before calculation.
ALTER TABLE gradebook.gradebook_groups
    DROP CONSTRAINT IF EXISTS gradebook_groups_weight_percent_check,
    DROP CONSTRAINT IF EXISTS chk_gradebook_group_weight,
    ADD CONSTRAINT chk_gradebook_group_weight CHECK (weight_percent BETWEEN 0 AND 100),
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE gradebook.gradebook_columns
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS gradebook.course_gradebook_versions (
    course_id UUID PRIMARY KEY REFERENCES course.courses(id) ON DELETE CASCADE,
    structure_version INTEGER NOT NULL DEFAULT 1 CHECK (structure_version >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_gradebook_source_column
    ON gradebook.gradebook_columns(course_id, item_type, item_id)
    WHERE item_id IS NOT NULL AND item_type IN ('ASSIGNMENT', 'EXAMINATION');
