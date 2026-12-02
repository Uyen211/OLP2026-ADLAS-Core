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

BEGIN;

CREATE TABLE IF NOT EXISTS identity.auth_sessions (
    access_jti VARCHAR(64) PRIMARY KEY,
    refresh_jti VARCHAR(64) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES identity.users(id) ON DELETE CASCADE,
    ip_address VARCHAR(45),
    user_agent VARCHAR(255),
    issued_at TIMESTAMPTZ NOT NULL,
    access_expires_at TIMESTAMPTZ NOT NULL,
    refresh_expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_auth_sessions_user_id ON identity.auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS ix_auth_sessions_access_expires_at ON identity.auth_sessions(access_expires_at);
CREATE INDEX IF NOT EXISTS ix_auth_sessions_refresh_jti ON identity.auth_sessions(refresh_jti);

COMMENT ON TABLE identity.auth_sessions IS
    'Issued JWT identifiers and non-secret session metadata for Admin session monitoring; raw tokens are not stored.';

COMMIT;
