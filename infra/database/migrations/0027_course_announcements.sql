-- A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core | Framework: EBAF
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.0
-- @author    TLU-TNU (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
-- This software is open-source under the MIT License for unrestricted educational reuse.

CREATE TABLE IF NOT EXISTS course.course_announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES course.courses(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    attachment_url VARCHAR(500),
    attachment_name VARCHAR(255),
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_course_announcements_course_pinned
    ON course.course_announcements (course_id, is_pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS course.course_announcement_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    announcement_id UUID NOT NULL REFERENCES course.course_announcements(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_course_announcement_comments_ann
    ON course.course_announcement_comments (announcement_id, created_at ASC);
