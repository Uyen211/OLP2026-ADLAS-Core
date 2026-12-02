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

-- Immutable, versioned evidence for Gradebook results.
-- Safe to re-run against an existing development database.

CREATE TABLE IF NOT EXISTS gradebook.grade_calculation_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    structure_version INTEGER NOT NULL CHECK (structure_version > 0),
    calculation_version INTEGER NOT NULL CHECK (calculation_version > 0),
    input_digest_sha256 VARCHAR(64) NOT NULL CHECK (input_digest_sha256 ~ '^[0-9a-f]{64}$'),
    process_score_10 NUMERIC(4,1),
    final_score_10 NUMERIC(4,1),
    total_score_10 NUMERIC(4,1),
    letter_grade VARCHAR(2),
    gpa_4 NUMERIC(2,1),
    hurdle_status VARCHAR(20) NOT NULL CHECK (hurdle_status IN ('PASSED', 'FAILED', 'NOT_APPLICABLE')),
    is_provisional BOOLEAN NOT NULL,
    missing_count INTEGER NOT NULL DEFAULT 0 CHECK (missing_count >= 0),
    triggered_by VARCHAR(30) NOT NULL,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_grade_calculation_run_version UNIQUE (course_id, user_id, calculation_version)
);

CREATE INDEX IF NOT EXISTS ix_grade_calculation_runs_student_created
    ON gradebook.grade_calculation_runs(course_id, user_id, calculated_at DESC);

CREATE TABLE IF NOT EXISTS gradebook.grade_calculation_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID NOT NULL REFERENCES gradebook.grade_calculation_runs(id) ON DELETE CASCADE,
    group_id UUID NOT NULL,
    column_id UUID,
    source_level VARCHAR(20) NOT NULL CHECK (source_level IN ('GROUP', 'COLUMN')),
    source_type VARCHAR(30) NOT NULL,
    source_id UUID,
    group_title VARCHAR(100) NOT NULL,
    column_title VARCHAR(150),
    raw_score NUMERIC(8,2),
    max_points NUMERIC(8,2),
    normalized_score_10 NUMERIC(8,4),
    component_weight NUMERIC(8,4),
    group_weight NUMERIC(5,2) NOT NULL,
    late_penalty NUMERIC(8,2),
    peer_factor NUMERIC(8,4),
    contribution_to_group NUMERIC(8,4),
    contribution_to_total NUMERIC(8,4),
    is_missing BOOLEAN NOT NULL DEFAULT FALSE,
    is_dropped BOOLEAN NOT NULL DEFAULT FALSE,
    is_hurdle_source BOOLEAN NOT NULL DEFAULT FALSE,
    rounding_rule VARCHAR(40) NOT NULL DEFAULT 'ROUND_HALF_UP_1DP',
    explanation_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS ix_grade_calculation_components_run
    ON gradebook.grade_calculation_components(run_id);

COMMENT ON TABLE gradebook.grade_calculation_runs IS
    'Immutable calculation snapshot and input digest for one student and calculation version.';
COMMENT ON TABLE gradebook.grade_calculation_components IS
    'Group and column level numeric evidence for one grade_calculation_run; no document locators are stored.';
