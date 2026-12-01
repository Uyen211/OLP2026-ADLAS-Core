# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Replay-safe PostgreSQL migration runner for existing ADLAS volumes."""

from __future__ import annotations

import argparse
import asyncio
import hashlib
from pathlib import Path

import asyncpg


ROOT = Path(__file__).resolve().parent
INIT_DIR = ROOT.parent / "init-scripts"
MIGRATION_TABLE = "system.schema_migrations"


def checksum(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


async def ensure_ledger(conn: asyncpg.Connection) -> None:
    await conn.execute(
        """
        CREATE SCHEMA IF NOT EXISTS system;
        CREATE TABLE IF NOT EXISTS system.schema_migrations (
            version VARCHAR(120) PRIMARY KEY,
            checksum_sha256 CHAR(64) NOT NULL,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        """
    )


async def applied(conn: asyncpg.Connection) -> dict[str, str]:
    rows = await conn.fetch(
        "SELECT version, checksum_sha256 FROM system.schema_migrations"
    )
    return {str(row["version"]): str(row["checksum_sha256"]) for row in rows}


async def baseline_init(conn: asyncpg.Connection) -> None:
    await ensure_ledger(conn)
    known = await applied(conn)
    for path in sorted(INIT_DIR.glob("*.sql")):
        version = f"bootstrap/{path.name}"
        digest = checksum(path)
        previous = known.get(version)
        if previous and previous != digest:
            raise RuntimeError(f"checksum changed for applied bootstrap: {path.name}")
        if not previous:
            await conn.execute(
                "INSERT INTO system.schema_migrations(version, checksum_sha256) VALUES($1, $2)",
                version,
                digest,
            )


async def upgrade(conn: asyncpg.Connection) -> None:
    await ensure_ledger(conn)
    known = await applied(conn)
    for path in sorted(ROOT.glob("[0-9][0-9][0-9][0-9]_*.sql")):
        version = path.name
        digest = checksum(path)
        previous = known.get(version)
        if previous:
            if previous != digest:
                raise RuntimeError(f"checksum changed for applied migration: {version}")
            continue
        async with conn.transaction():
            await conn.execute(path.read_text(encoding="utf-8"))
            await conn.execute(
                "INSERT INTO system.schema_migrations(version, checksum_sha256) VALUES($1, $2)",
                version,
                digest,
            )


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--database-url", required=True)
    parser.add_argument("command", choices=("baseline-init", "upgrade"))
    args = parser.parse_args()
    conn = await asyncpg.connect(args.database_url)
    try:
        if args.command == "baseline-init":
            await baseline_init(conn)
        else:
            await upgrade(conn)
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
