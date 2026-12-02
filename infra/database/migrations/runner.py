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


def _normalize_asyncpg_url(database_url: str) -> str:
    if database_url.startswith("postgresql+asyncpg://"):
        return database_url.replace("postgresql+asyncpg://", "postgresql://", 1)
    return database_url


async def _connect_with_retry(database_url: str, *, wait_bootstrap: bool = False) -> asyncpg.Connection:
    dsn = _normalize_asyncpg_url(database_url)
    last_exc: Exception | None = None
    for _ in range(30):
        try:
            conn = await asyncpg.connect(dsn)
            if wait_bootstrap:
                ready = await conn.fetchval(
                    "SELECT to_regclass('identity.users') IS NOT NULL"
                )
                if not ready:
                    await conn.close()
                    await asyncio.sleep(1)
                    continue
            return conn
        except Exception as exc:  # pragma: no cover - startup retry
            last_exc = exc
            await asyncio.sleep(1)
    raise RuntimeError(f"Database not ready for migrations: {last_exc}")


async def auto_upgrade(conn: asyncpg.Connection) -> None:
    await ensure_ledger(conn)
    known = await applied(conn)
    if not any(version.startswith("bootstrap/") for version in known):
        await baseline_init(conn)
    await upgrade(conn)


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--database-url", required=True)
    parser.add_argument("command", choices=("baseline-init", "upgrade", "auto-upgrade"))
    args = parser.parse_args()
    conn = await _connect_with_retry(
        args.database_url,
        wait_bootstrap=(args.command in ("baseline-init", "auto-upgrade")),
    )
    try:
        if args.command == "baseline-init":
            await baseline_init(conn)
        elif args.command == "auto-upgrade":
            await auto_upgrade(conn)
        else:
            await upgrade(conn)
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
