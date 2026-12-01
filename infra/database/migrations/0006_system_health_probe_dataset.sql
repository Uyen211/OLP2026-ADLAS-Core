-- Keep gateway/workflow health persistence in the replay-safe migration ledger.
-- Init scripts still provision the same table for new containers; this makes
-- upgrades self-contained when the migration runner is used independently.
CREATE TABLE IF NOT EXISTS system.service_health_probes (
    component_id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    endpoint TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('HEALTHY', 'DEGRADED', 'UNHEALTHY', 'UNKNOWN')),
    latency_ms NUMERIC(10, 2) NOT NULL DEFAULT 0,
    checked_at TIMESTAMPTZ NOT NULL,
    last_success_at TIMESTAMPTZ,
    threshold_ms INTEGER NOT NULL DEFAULT 1000 CHECK (threshold_ms > 0),
    details JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS ix_service_health_probes_checked_at
    ON system.service_health_probes (checked_at DESC);
