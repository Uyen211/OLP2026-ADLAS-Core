-- A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
-- Core Architecture: DX-OS Open-Core
-- SPDX-License-Identifier: MIT
-- @data-license CC-BY-4.0 (seed/sample data) | Schema: MIT
-- @version   1.0.1
-- @author    TLU-TNU (Thuy Loi University - OLP 2026)
-- @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-- @license   MIT License (see LICENSE file in root directory)
-- @see       https://github.com/Uyen211/TLU_TNU
-- This software is open-source under the MIT License for unrestricted educational reuse.

ALTER TABLE identity.users
    ADD COLUMN IF NOT EXISTS force_password_change BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_identity_users_activation
    ON identity.users (force_password_change) WHERE force_password_change = TRUE;
