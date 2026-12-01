-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

ALTER TABLE assessment.assignments
    ADD COLUMN IF NOT EXISTS until_date_source varchar(10) NOT NULL DEFAULT 'LEGACY'
        CHECK (until_date_source IN ('AUTO','MANUAL','LEGACY'));
ALTER TABLE assessment.assignment_milestones
    ADD COLUMN IF NOT EXISTS until_date_source varchar(10) NOT NULL DEFAULT 'LEGACY'
        CHECK (until_date_source IN ('AUTO','MANUAL','LEGACY'));
