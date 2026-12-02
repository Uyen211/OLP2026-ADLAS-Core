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
