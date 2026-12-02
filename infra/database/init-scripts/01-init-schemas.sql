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

-- Create 7 Bounded Context Schemas + Supabase GoTrue auth schema
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS course;
CREATE SCHEMA IF NOT EXISTS learning;
CREATE SCHEMA IF NOT EXISTS assessment;
CREATE SCHEMA IF NOT EXISTS examination;
CREATE SCHEMA IF NOT EXISTS gradebook;
CREATE SCHEMA IF NOT EXISTS analytics;

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

COMMENT ON SCHEMA identity IS 'Bounded Context for user identity, authentication, and role assignments';
COMMENT ON SCHEMA course IS 'Bounded Context for syllabus, course templates, learning objectives, and enrollment';
COMMENT ON SCHEMA learning IS 'Bounded Context for learning materials, video checkpoints, and socratic dialogue';
COMMENT ON SCHEMA assessment IS 'Bounded Context for assignments, rubrics, submissions, and viva defense sandbox';
COMMENT ON SCHEMA examination IS 'Bounded Context for question bank, snapshot exams, and autosave sessions';
COMMENT ON SCHEMA gradebook IS 'Bounded Context for dynamic gradebook, hurdle calculations, and speedgrader audits';
COMMENT ON SCHEMA analytics IS 'Bounded Context for student competency radar profiles and class knowledge gap heatmap';
