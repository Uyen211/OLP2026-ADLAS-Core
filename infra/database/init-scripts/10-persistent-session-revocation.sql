-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT
-- Persistent JTI revocation shared by all API workers (T1-C-M0-01).

CREATE TABLE IF NOT EXISTS identity.revoked_tokens (
    jti VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reason VARCHAR(255)
);

CREATE INDEX IF NOT EXISTS ix_revoked_tokens_expiry
    ON identity.revoked_tokens (expires_at);
CREATE INDEX IF NOT EXISTS ix_revoked_tokens_user_expiry
    ON identity.revoked_tokens (user_id, expires_at);
