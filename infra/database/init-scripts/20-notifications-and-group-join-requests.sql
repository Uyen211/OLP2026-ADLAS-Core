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

-- Add recipient-scoped in-app notifications and approval-based group membership.
-- This migration is additive and safe to re-run against an existing database.

CREATE TABLE IF NOT EXISTS system.user_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    course_id UUID REFERENCES course.courses(id) ON DELETE SET NULL,
    source_event_id UUID REFERENCES system.outbox_events(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    target_type VARCHAR(80),
    target_id UUID,
    target_url TEXT,
    dedupe_key VARCHAR(200) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at TIMESTAMPTZ,
    CONSTRAINT uq_user_notifications_recipient_dedupe UNIQUE (recipient_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS ix_user_notifications_recipient_feed
    ON system.user_notifications (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_user_notifications_recipient_unread
    ON system.user_notifications (recipient_id, created_at DESC)
    WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_user_notifications_course_feed
    ON system.user_notifications (course_id, created_at DESC)
    WHERE course_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS system.notification_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id UUID NOT NULL REFERENCES system.user_notifications(id) ON DELETE CASCADE,
    channel VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    last_error_code VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    delivered_at TIMESTAMPTZ,
    CONSTRAINT chk_notification_delivery_channel CHECK (channel IN ('EMAIL')),
    CONSTRAINT chk_notification_delivery_status CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
    CONSTRAINT uq_notification_delivery_channel UNIQUE (notification_id, channel)
);

CREATE INDEX IF NOT EXISTS ix_notification_deliveries_pending
    ON system.notification_deliveries (status, created_at)
    WHERE status IN ('PENDING', 'FAILED');

CREATE TABLE IF NOT EXISTS assessment.group_join_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES assessment.student_groups(id) ON DELETE RESTRICT,
    requester_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at TIMESTAMPTZ,
    decided_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    decision_note TEXT,
    CONSTRAINT chk_group_join_request_status
        CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN')),
    CONSTRAINT chk_group_join_request_decision
        CHECK ((status = 'PENDING' AND decided_at IS NULL)
            OR (status <> 'PENDING' AND decided_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_group_join_requests_pending
    ON assessment.group_join_requests (group_id, requester_id)
    WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS ix_group_join_requests_group_queue
    ON assessment.group_join_requests (group_id, requested_at)
    WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS ix_group_join_requests_requester_history
    ON assessment.group_join_requests (requester_id, requested_at DESC);

COMMENT ON TABLE system.user_notifications IS
    'Recipient-scoped in-app notifications created idempotently from committed business events.';
COMMENT ON TABLE assessment.group_join_requests IS
    'Approval workflow for joining an existing student group; membership is created only after acceptance.';
