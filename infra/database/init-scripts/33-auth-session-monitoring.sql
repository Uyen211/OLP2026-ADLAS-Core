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
