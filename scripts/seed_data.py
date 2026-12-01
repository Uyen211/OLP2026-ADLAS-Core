# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Seed the unified ADLAS demo on an explicitly selected database."""

import argparse
import asyncio
import os
import sys
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url", default=os.environ.get("DATABASE_URL"))
    args = parser.parse_args()
    if not args.database_url:
        parser.error("provide --database-url or set DATABASE_URL explicitly")

    os.environ["DATABASE_URL"] = args.database_url
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

    from seed_gradebook_golden import seed_gradebook_golden
    from seed_learning_demo import seed_learning_demo
    from seed_tv3_demo import seed_tv3_demo

    async def seed_all() -> None:
        await seed_learning_demo()
        await seed_tv3_demo()
        result = await seed_gradebook_golden(verify=False)
        print(f"Gradebook demo seeded: {result}")

    asyncio.run(seed_all())


if __name__ == "__main__":
    main()
