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

Migrations `0022` through `0025` add the TV2 Learning checkpoints, Socratic 3-turn
exercises, Tutor RAG tables, Student Dashboard Phase 2 snapshots, and Heatmap
diagnostic columns.
