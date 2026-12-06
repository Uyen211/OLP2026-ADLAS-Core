-- A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.1
-- @author    TLU-TNU (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/TLU_TNU
-- This software is open-source under the MIT License for unrestricted educational reuse.

-- Additive schema extensions for Phase 2 (T2-P-M3-04 & T2-I-M3-05).
-- Safe to run multiple times (idempotent via IF NOT EXISTS).

ALTER TABLE assessment.assignment_submissions
    ADD COLUMN IF NOT EXISTS project_title VARCHAR(255) NULL;
