-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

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
