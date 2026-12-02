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

-- Bi-directional synchronization for category_key and category_scope during cutover.
CREATE OR REPLACE FUNCTION gradebook.sync_gradebook_group_category()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.category_key IS NULL AND NEW.category_scope IS NOT NULL THEN
        NEW.category_key := NEW.category_scope;
    END IF;
    IF NEW.category_scope IS NULL AND NEW.category_key IS NOT NULL THEN
        NEW.category_scope := NEW.category_key;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_gradebook_group_category_sync ON gradebook.gradebook_groups;
CREATE TRIGGER trg_gradebook_group_category_sync
    BEFORE INSERT OR UPDATE ON gradebook.gradebook_groups
    FOR EACH ROW
    EXECUTE FUNCTION gradebook.sync_gradebook_group_category();
