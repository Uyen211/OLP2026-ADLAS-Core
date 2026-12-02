-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

ALTER TABLE system.outbox_events ADD COLUMN IF NOT EXISTS next_retry_at timestamptz;
CREATE INDEX IF NOT EXISTS ix_outbox_pending_retry
    ON system.outbox_events (next_retry_at, created_at) WHERE status = 'PENDING';
