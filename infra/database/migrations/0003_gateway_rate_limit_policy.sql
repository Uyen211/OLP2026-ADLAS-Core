-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

CREATE TABLE IF NOT EXISTS system.gateway_rate_limit_policies (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    standard_rpm INTEGER NOT NULL CHECK (standard_rpm BETWEEN 10 AND 10000),
    exam_rpm INTEGER NOT NULL CHECK (exam_rpm BETWEEN 300 AND 10000),
    ip_block_duration_minutes INTEGER NOT NULL CHECK (ip_block_duration_minutes IN (1, 5, 15)),
    exam_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO system.gateway_rate_limit_policies
    (id, standard_rpm, exam_rpm, ip_block_duration_minutes, exam_mode_enabled)
VALUES (1, 120, 300, 5, FALSE)
ON CONFLICT (id) DO NOTHING;
