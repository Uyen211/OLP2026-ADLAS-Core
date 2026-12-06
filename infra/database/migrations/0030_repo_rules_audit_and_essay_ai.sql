-- A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core | Framework: EBAF
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.0
-- @author    TLU-TNU (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
-- This software is open-source under the MIT License for unrestricted educational reuse.

ALTER TABLE assessment.assignments
    ADD COLUMN IF NOT EXISTS repo_rules JSONB NULL;

ALTER TABLE assessment.assignment_milestones
    ADD COLUMN IF NOT EXISTS repo_rules JSONB NULL;

ALTER TABLE assessment.assignment_submissions
    ADD COLUMN IF NOT EXISTS repo_audit_data JSONB NULL;

ALTER TABLE examination.quiz_submissions
    ADD COLUMN IF NOT EXISTS ai_essay_proposals JSONB NULL;

ALTER TABLE examination.quiz_submissions
    ADD COLUMN IF NOT EXISTS essay_feedbacks JSONB NULL;
