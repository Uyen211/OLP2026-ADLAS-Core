-- Add semantic idempotency for scheduled outbox events.
ALTER TABLE system.outbox_events
    ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(200);

CREATE UNIQUE INDEX IF NOT EXISTS uq_outbox_events_dedupe_key
    ON system.outbox_events (dedupe_key)
    WHERE dedupe_key IS NOT NULL;
