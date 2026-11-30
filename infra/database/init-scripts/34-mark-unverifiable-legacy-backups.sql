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
