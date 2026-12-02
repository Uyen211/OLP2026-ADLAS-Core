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

-- TV3: immutable, tamper-evident pledge chain (additive and replay-safe).
CREATE EXTENSION IF NOT EXISTS pgcrypto;
ALTER TABLE assessment.integrity_pledges
    ADD COLUMN IF NOT EXISTS previous_hash VARCHAR(64),
    ADD COLUMN IF NOT EXISTS current_hash VARCHAR(64);

UPDATE assessment.integrity_pledges
SET current_hash = encode(digest(
    COALESCE(previous_hash, '') || '|' || id::text || '|' || assignment_id::text || '|' || user_id::text || '|' || signed_at::text,
    'sha256'), 'hex')
WHERE current_hash IS NULL OR current_hash = '';

ALTER TABLE assessment.integrity_pledges
    ALTER COLUMN current_hash SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_integrity_pledges_chain
    ON assessment.integrity_pledges (assignment_id, user_id, signed_at DESC, current_hash);
