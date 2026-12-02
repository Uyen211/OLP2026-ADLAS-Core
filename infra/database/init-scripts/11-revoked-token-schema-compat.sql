-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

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
