# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Safe OpenAPI routing smoke test for the running local Docker backend.

The sweep uses seeded test identities and nonexistent UUIDs with empty request
bodies. It checks route/auth/validation/database error handling for unexpected
5xx responses without changing real course/submission data. Operations that
restart services, revoke sessions, reindex, back up, or delete files are skipped.
"""

import asyncio
from collections import Counter
from typing import Any
from urllib.parse import urlencode

import httpx

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import create_access_token
from app.modules.system.models import User
from sqlalchemy import select

BASE_URL = "http://127.0.0.1:8080"
SMOKE_UUID = "00000000-0000-0000-0000-000000000001"
SKIP_PATH_PARTS = (
    "/auth/logout",
    "/auth/mfa/enable",
    "/auth/mfa/disable",
    "/auth/password/reset",
    "/system/revoke-session",
    "/database/reindex",
    "/database/backup",
    "/storage/cleanup-orphaned",
    "/gateway/modules/",
    "/tasks/dlq/",
    "/assessments/upload",
)


async def seeded_tokens() -> dict[str, str]:
    async with AsyncSessionLocal() as db:
        users = (
            await db.execute(
                select(User).where(
                    User.email.in_(
                        [
                            "upload.tester@adlas.edu.vn",
                            "reviewer.tester@adlas.edu.vn",
                            "admin.tester@adlas.edu.vn",
                            "olp.sv01@example.com",
                            "olp.gv01@example.com",
                            "olp.admin@example.com",
                        ]
                    )
                )
            )
        ).scalars().all()
    by_email = {user.email: user for user in users}
    if all(e in by_email for e in ("upload.tester@adlas.edu.vn", "reviewer.tester@adlas.edu.vn", "admin.tester@adlas.edu.vn")):
        required = {
            "student": "upload.tester@adlas.edu.vn",
            "reviewer": "reviewer.tester@adlas.edu.vn",
            "admin": "admin.tester@adlas.edu.vn",
        }
    else:
        required = {
            "student": "olp.sv01@example.com",
            "reviewer": "olp.gv01@example.com",
            "admin": "olp.admin@example.com",
        }
    missing = [email for email in required.values() if email not in by_email]
    if missing:
        raise RuntimeError(f"Missing seeded smoke identities: {', '.join(missing)}")
    return {
        name: create_access_token(str(by_email[email].id), claims={"type": "access"})
        for name, email in required.items()
    }


def sample_path_value(name: str, schema: dict[str, Any]) -> str:
    if schema.get("format") == "uuid" or name.endswith("_id") or name == "id":
        return SMOKE_UUID
    return {
        "action": "preview",
        "group_set_name": "API-SMOKE",
        "module_id": "unknown-module",
        "path": "sample.txt",
    }.get(name, "api-smoke")


def select_token(tags: list[str], method: str, path: str, tokens: dict[str, str]) -> str:
    tag = " ".join(tags).lower()
    if "platform admin" in tag or "system" in tag:
        return tokens["admin"]
    if "assessment" in tag or "gradebook" in tag or "course" in tag or "academic" in tag:
        if method in {"post", "put", "patch", "delete"} and "submission" in path:
            return tokens["student"]
        return tokens["reviewer"]
    return tokens["student"]


async def main() -> None:
    tokens = await seeded_tokens()
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=15.0) as client:
        spec_response = await client.get("/openapi.json")
        spec_response.raise_for_status()
        spec = spec_response.json()
        status_counts: Counter[str] = Counter()
        failures: list[str] = []
        skipped: list[str] = []
        attempted = 0

        for path, path_item in spec.get("paths", {}).items():
            for method, operation in path_item.items():
                method_lower = method.lower()
                if method_lower not in {"get", "post", "put", "patch", "delete"}:
                    continue
                if any(fragment in path for fragment in SKIP_PATH_PARTS):
                    skipped.append(f"{method_lower.upper()} {path}")
                    continue

                resolved_path = path
                for parameter in operation.get("parameters", []):
                    if parameter.get("in") == "path":
                        name = parameter["name"]
                        resolved_path = resolved_path.replace(
                            "{" + name + "}",
                            sample_path_value(name, parameter.get("schema", {})),
                        )

                query: dict[str, str] = {}
                for parameter in operation.get("parameters", []):
                    if parameter.get("in") == "query" and parameter.get("required"):
                        query[parameter["name"]] = sample_path_value(
                            parameter["name"], parameter.get("schema", {})
                        )
                if query:
                    resolved_path += "?" + urlencode(query)

                tag_list = operation.get("tags", [])
                token = select_token(tag_list, method_lower, path, tokens)
                headers = {"Authorization": f"Bearer {token}"}
                request_body = operation.get("requestBody", {})
                kwargs: dict[str, Any] = {"headers": headers}
                if request_body.get("required"):
                    kwargs["json"] = {}

                attempted += 1
                label = f"{method_lower.upper()} {resolved_path}"
                try:
                    response = await client.request(method_lower, resolved_path, **kwargs)
                    status_counts[str(response.status_code)] += 1
                    if response.status_code >= 500:
                        failures.append(f"{label} -> {response.status_code}: {response.text[:300]}")
                except Exception as exc:  # report transport/serialization failures as smoke failures
                    failures.append(f"{label} -> {type(exc).__name__}: {exc}")

        print(f"OpenAPI operations exercised: {attempted}")
        print(f"Operations skipped for side-effect safety: {len(skipped)}")
        print("HTTP statuses: " + ", ".join(f"{status}={count}" for status, count in sorted(status_counts.items())))
        if failures:
            print("5xx/transport failures:")
            for failure in failures:
                print(f"  {failure}")
            raise SystemExit(1)
        print("No 5xx or transport failures in the exercised operations.")


if __name__ == "__main__":
    asyncio.run(main())
