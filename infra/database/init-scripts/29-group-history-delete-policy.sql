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

-- P3 follow-up: retain group history while archived, but cascade it when a
-- submission-free assignment is explicitly deleted.
ALTER TABLE assessment.group_leader_nominations
    DROP CONSTRAINT IF EXISTS group_leader_nominations_group_id_fkey;
ALTER TABLE assessment.group_leader_nominations
    ADD CONSTRAINT group_leader_nominations_group_id_fkey
    FOREIGN KEY (group_id) REFERENCES assessment.student_groups(id) ON DELETE CASCADE;

ALTER TABLE assessment.group_leader_votes
    DROP CONSTRAINT IF EXISTS group_leader_votes_group_id_fkey;
ALTER TABLE assessment.group_leader_votes
    ADD CONSTRAINT group_leader_votes_group_id_fkey
    FOREIGN KEY (group_id) REFERENCES assessment.student_groups(id) ON DELETE CASCADE;
ALTER TABLE assessment.group_leader_votes
    DROP CONSTRAINT IF EXISTS group_leader_votes_nomination_id_fkey;
ALTER TABLE assessment.group_leader_votes
    ADD CONSTRAINT group_leader_votes_nomination_id_fkey
    FOREIGN KEY (nomination_id) REFERENCES assessment.group_leader_nominations(id) ON DELETE CASCADE;

ALTER TABLE assessment.group_management_audit
    DROP CONSTRAINT IF EXISTS group_management_audit_group_id_fkey;
ALTER TABLE assessment.group_management_audit
    ADD CONSTRAINT group_management_audit_group_id_fkey
    FOREIGN KEY (group_id) REFERENCES assessment.student_groups(id) ON DELETE CASCADE;
