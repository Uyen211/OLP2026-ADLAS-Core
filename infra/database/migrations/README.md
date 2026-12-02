# Backend database migrations

This directory contains versioned migrations for databases that already have
the bootstrap SQL from `../init-scripts`. Bootstrap scripts are not replayed on
an existing volume. The runner creates `system.schema_migrations`, records a
SHA-256 checksum for every applied file, and refuses to continue when an
applied migration is changed.

Usage from the repository root:

```text
python infra/database/migrations/runner.py --database-url <DATABASE_URL> baseline-init
python infra/database/migrations/runner.py --database-url <DATABASE_URL> upgrade
```

`baseline-init` records the current init-script checksums without executing
them. It is intended for an existing database that was created by Docker
bootstrap. `upgrade` applies only numbered migration files in this directory.

Migration 0020 adds the TV2 Learning checkpoint, Bloom, Socratic exercise, and tutor schema to existing databases. A fresh Docker database creates these objects in bootstrap. Run schema upgrades before seeding.

Migration 0024 repairs legacy GoTrue databases where Auth enum types and the GoTrue migration ledger were created in `public`. It moves the recognized enum types used by Auth and copies the version entries into an empty Auth ledger. Apply the migration before recreating GoTrue with the explicit `auth` search path. Recreate Kong after changing its declarative routing so the running service configuration reloads.

From the repository root, pass the demo database explicitly. Set UPLOAD_DIR to the upload directory for the target environment.

    python scripts/seed_data.py --database-url <SQLALCHEMY_DATABASE_URL>

The unified seed loads the TV2 Learning data, the TV3 exam and project demo in
`IT4409 / L01`, and the TV1 Gradebook fixture in `SE-GOLDEN-01 / 01`.
It does not run schema migrations or truncate tables. The Gradebook seed
reapplies fixture scores to the dedicated demo course. Use a demo database.

Fixture loading and expected-score verification are separate. Run
`verify_gradebook_golden()` from `scripts.seed_gradebook_golden` to compare
persisted calculations with the expected scores in the JSON fixture.
