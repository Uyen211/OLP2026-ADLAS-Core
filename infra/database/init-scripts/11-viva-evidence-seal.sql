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

-- Persist sealed Viva evidence as append-only academic evidence.
ALTER TABLE assessment.viva_transcripts
    ADD COLUMN IF NOT EXISTS evidence_checksum VARCHAR(64) NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_viva_duration_positive') THEN
        ALTER TABLE assessment.viva_transcripts
            ADD CONSTRAINT chk_viva_duration_positive
            CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 300 AND 3000);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_viva_seal_complete') THEN
        ALTER TABLE assessment.viva_transcripts
            ADD CONSTRAINT chk_viva_seal_complete
            CHECK ((sealed_at IS NULL AND evidence_checksum IS NULL)
                OR (sealed_at IS NOT NULL AND status IN ('COMPLETED', 'TIMEOUT')
                    AND evidence_checksum ~ '^[0-9a-f]{64}$'));
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION assessment.prevent_sealed_viva_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.sealed_at IS NOT NULL THEN
            RAISE EXCEPTION 'sealed Viva evidence is immutable';
        END IF;
        RETURN OLD;
    END IF;
    IF OLD.sealed_at IS NOT NULL AND (
        NEW.id IS DISTINCT FROM OLD.id OR
        NEW.submission_id IS DISTINCT FROM OLD.submission_id OR
        NEW.status IS DISTINCT FROM OLD.status OR
        NEW.questions_answers IS DISTINCT FROM OLD.questions_answers OR
        NEW.violation_logs IS DISTINCT FROM OLD.violation_logs OR
        NEW.started_at IS DISTINCT FROM OLD.started_at OR
        NEW.completed_at IS DISTINCT FROM OLD.completed_at OR
        NEW.duration_seconds IS DISTINCT FROM OLD.duration_seconds OR
        NEW.current_question_index IS DISTINCT FROM OLD.current_question_index OR
        NEW.sealed_at IS DISTINCT FROM OLD.sealed_at OR
        NEW.evidence_checksum IS DISTINCT FROM OLD.evidence_checksum
    ) THEN
        RAISE EXCEPTION 'sealed Viva evidence is immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_viva_evidence_immutable ON assessment.viva_transcripts;
CREATE TRIGGER trg_viva_evidence_immutable
    BEFORE UPDATE OR DELETE ON assessment.viva_transcripts
    FOR EACH ROW EXECUTE FUNCTION assessment.prevent_sealed_viva_mutation();
