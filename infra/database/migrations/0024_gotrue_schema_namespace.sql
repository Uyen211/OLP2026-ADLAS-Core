-- Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-- SPDX-License-Identifier: MIT

-- Older GoTrue containers created unqualified enum types and their ledger in
-- public before an explicit search_path was configured.
DO $$
DECLARE
    auth_enum text;
BEGIN
    FOREACH auth_enum IN ARRAY ARRAY[
        'aal_level', 'code_challenge_method', 'factor_status',
        'factor_type', 'one_time_token_type'
    ] LOOP
        IF to_regtype(format('auth.%I', auth_enum)) IS NULL AND EXISTS (
            SELECT 1
            FROM pg_type t
            JOIN pg_namespace n ON n.oid = t.typnamespace
            JOIN pg_attribute a ON a.atttypid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
            JOIN pg_class c ON c.oid = a.attrelid
            JOIN pg_namespace owner_schema ON owner_schema.oid = c.relnamespace
            WHERE n.nspname = 'public' AND t.typname = auth_enum
              AND t.typtype = 'e' AND owner_schema.nspname = 'auth'
        ) THEN
            EXECUTE format('ALTER TYPE public.%I SET SCHEMA auth', auth_enum);
        END IF;
    END LOOP;

    IF to_regclass('public.schema_migrations') IS NOT NULL
       AND to_regclass('auth.schema_migrations') IS NOT NULL
       AND to_regclass('auth.mfa_factors') IS NOT NULL
       AND EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'schema_migrations'
             AND column_name = 'version'
       ) THEN
        IF EXISTS (SELECT 1 FROM public.schema_migrations WHERE version = '20210710035447')
           AND NOT EXISTS (SELECT 1 FROM auth.schema_migrations) THEN
            INSERT INTO auth.schema_migrations (version)
            SELECT version FROM public.schema_migrations
            WHERE version ~ '^([0-9]{14}|00)$';
        END IF;
    END IF;
END
$$;
