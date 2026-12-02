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

-- Upgrade the legacy token_hash table without discarding existing revocations.
DO $$
BEGIN
    IF to_regclass('identity.revoked_tokens') IS NOT NULL
       AND EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'identity'
             AND table_name = 'revoked_tokens'
             AND column_name = 'token_hash'
       )
       AND NOT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'identity'
             AND table_name = 'revoked_tokens'
             AND column_name = 'jti'
       ) THEN
        ALTER TABLE identity.revoked_tokens RENAME COLUMN token_hash TO jti;
    END IF;
END $$;

ALTER TABLE identity.revoked_tokens
    ADD COLUMN IF NOT EXISTS reason VARCHAR(255);

CREATE INDEX IF NOT EXISTS ix_revoked_tokens_expiry
    ON identity.revoked_tokens (expires_at);
CREATE INDEX IF NOT EXISTS ix_revoked_tokens_user_expiry
    ON identity.revoked_tokens (user_id, expires_at);
