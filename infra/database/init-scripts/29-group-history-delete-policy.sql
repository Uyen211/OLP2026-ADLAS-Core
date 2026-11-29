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
