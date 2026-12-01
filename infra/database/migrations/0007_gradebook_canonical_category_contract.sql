-- Canonical Gradebook fields from data-model.md. Legacy columns remain during
-- compatibility cutover, but all rows receive an explicit target category.
ALTER TABLE gradebook.gradebook_groups
    ADD COLUMN IF NOT EXISTS category_key VARCHAR(20);

UPDATE gradebook.gradebook_groups
SET category_key = CASE category_scope
    WHEN 'assignments' THEN 'assignments'
    WHEN 'attendance' THEN 'attendance'
    WHEN 'midterm' THEN 'midterm'
    WHEN 'final' THEN 'final'
    ELSE NULL
END
WHERE category_key IS NULL;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM gradebook.gradebook_groups WHERE category_key IS NULL) THEN
        RAISE EXCEPTION 'Gradebook canonical category migration requires explicit remediation for unmapped groups';
    END IF;
END $$;

ALTER TABLE gradebook.gradebook_groups
    ALTER COLUMN category_key SET NOT NULL;
ALTER TABLE gradebook.gradebook_groups
    ADD CONSTRAINT chk_gradebook_group_category_key
    CHECK (category_key IN ('assignments', 'attendance', 'midterm', 'final'));
CREATE INDEX IF NOT EXISTS ix_gradebook_groups_course_category
    ON gradebook.gradebook_groups (course_id, category_key, is_active);

ALTER TABLE gradebook.course_final_grades
    ADD COLUMN IF NOT EXISTS assignments_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS attendance_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS midterm_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS final_category_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS total_decision_status VARCHAR(24) NOT NULL DEFAULT 'PROVISIONAL';
ALTER TABLE gradebook.course_final_grades
    ADD CONSTRAINT chk_course_final_grade_decision_status
    CHECK (total_decision_status IN ('PROVISIONAL','READY_FOR_REVIEW','ACCEPTED','TEACHER_OVERRIDE'));

ALTER TABLE gradebook.grade_calculation_runs
    ADD COLUMN IF NOT EXISTS assignments_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS attendance_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS midterm_score_10 NUMERIC(4,1),
    ADD COLUMN IF NOT EXISTS final_category_score_10 NUMERIC(4,1);
