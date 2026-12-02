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

-- B1 verification query. Run after `baseline-init` + `upgrade` on a disposable DB.
-- Every row should be present; parity columns compare legacy and target counts.

WITH required_tables(schema_name, table_name) AS (
    VALUES
        ('learning', 'student_checkpoint_attempts'),
        ('attendance', 'sessions'),
        ('attendance', 'session_tokens'),
        ('attendance', 'records'),
        ('attendance', 'leave_requests'),
        ('attendance', 'audit_logs'),
        ('attendance', 'course_policies'),
        ('identity', 'login_attempts'),
        ('system', 'gateway_rate_limit_policies')
)
SELECT r.schema_name,
       r.table_name,
       to_regclass(format('%I.%I', r.schema_name, r.table_name)) IS NOT NULL AS exists
FROM required_tables r
ORDER BY r.schema_name, r.table_name;

SELECT 'attendance.sessions' AS dataset,
       (SELECT COUNT(*) FROM attendance.sessions) AS target_rows,
       CASE WHEN to_regclass('learning.attendance_sessions') IS NULL THEN NULL
            ELSE (SELECT COUNT(*) FROM learning.attendance_sessions) END AS legacy_rows,
       CASE WHEN to_regclass('learning.attendance_sessions') IS NULL THEN TRUE
            ELSE (SELECT COUNT(*) FROM attendance.sessions) >=
                 (SELECT COUNT(*) FROM learning.attendance_sessions) END AS row_count_ok
UNION ALL
SELECT 'attendance.session_tokens',
       (SELECT COUNT(*) FROM attendance.session_tokens),
       CASE WHEN to_regclass('learning.attendance_session_tokens') IS NULL THEN NULL
            ELSE (SELECT COUNT(*) FROM learning.attendance_session_tokens) END,
       CASE WHEN to_regclass('learning.attendance_session_tokens') IS NULL THEN TRUE
            ELSE (SELECT COUNT(*) FROM attendance.session_tokens) >=
                 (SELECT COUNT(*) FROM learning.attendance_session_tokens) END
UNION ALL
SELECT 'attendance.records',
       (SELECT COUNT(*) FROM attendance.records),
       CASE WHEN to_regclass('learning.attendance_records') IS NULL THEN NULL
            ELSE (SELECT COUNT(*) FROM learning.attendance_records) END,
       CASE WHEN to_regclass('learning.attendance_records') IS NULL THEN TRUE
            ELSE (SELECT COUNT(*) FROM attendance.records) >=
                 (SELECT COUNT(*) FROM learning.attendance_records) END;
