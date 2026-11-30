CREATE TABLE IF NOT EXISTS system.gateway_ip_whitelist (
    cidr VARCHAR(64) PRIMARY KEY,
    updated_by UUID REFERENCES identity.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
