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

ALTER TABLE system.backup_history
    DROP CONSTRAINT IF EXISTS backup_history_status_check;
ALTER TABLE system.backup_history
    ADD CONSTRAINT backup_history_status_check
    CHECK (status IN ('COMPLETED', 'FAILED', 'UNVERIFIED'));

UPDATE system.backup_history
   SET status = 'UNVERIFIED'
 WHERE status = 'COMPLETED'
   AND (storage_path IS NULL OR storage_path NOT LIKE 's3://adlas-backups/academic/%');

COMMENT ON COLUMN system.backup_history.status IS
    'Backup execution status. Legacy rows without verified object-storage paths are marked UNVERIFIED.';

COMMIT;
