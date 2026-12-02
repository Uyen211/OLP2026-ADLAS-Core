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

-- Migration 0022: Student Dashboard Phase 2 (Published Grade Snapshot & Radar Criterion Mappings)
-- Idempotent migration aligned with T2-P-M6-01 Phase 2 requirements.

ALTER TABLE gradebook.grades
    ADD COLUMN IF NOT EXISTS published_score NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS published_rubric_scores JSONB,
    ADD COLUMN IF NOT EXISTS published_feedback TEXT,
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS published_attempt_id UUID;

CREATE TABLE IF NOT EXISTS analytics.radar_criterion_mappings (
    criterion_id UUID NOT NULL,
    rubric_version INTEGER NOT NULL DEFAULT 1 CHECK (rubric_version > 0),
    axis TEXT NOT NULL
        CHECK (axis IN ('knowledge', 'practice', 'problem_solving', 'verification')),
    PRIMARY KEY (criterion_id, rubric_version)
);

ALTER TABLE examination.quiz_questions
    ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(30);

ALTER TABLE examination.quiz_attempt_questions
    ADD COLUMN IF NOT EXISTS bloom_level VARCHAR(30);
