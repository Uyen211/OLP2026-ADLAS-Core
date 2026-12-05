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

"""Shared helpers for seeded E2E tests against live ADLAS backend API."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
import uuid

import pytest

OLP_NS = uuid.UUID("a47ac10b-58cc-4372-a567-0e02b2c3d479")
API_BASE = os.environ.get("ADLAS_API_BASE_URL", "http://localhost:8080").rstrip("/") + "/api/v1"
DEMO_PASS = "OlpDemo2026!"


def oid(key: str) -> uuid.UUID:
    return uuid.uuid5(OLP_NS, f"adlas-olp-p0:{key}")


def p1id(key: str) -> uuid.UUID:
    return uuid.uuid5(OLP_NS, f"adlas-olp-p1:{key}")


def api_call(method: str, path: str, token: str | None = None, payload: dict | None = None) -> tuple[int, dict | list | bytes]:
    url = f"{API_BASE}{path}"
    headers: dict[str, str] = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read()
            ct = resp.headers.get("Content-Type", "")
            if "application/json" in ct:
                return resp.status, json.loads(raw.decode("utf-8"))
            return resp.status, raw
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            return exc.code, json.loads(raw.decode("utf-8"))
        except Exception:
            return exc.code, raw


@pytest.fixture(scope="session")
def tokens() -> dict[str, str]:
    out = {}
    for role, email in [
        ("admin", "olp.admin@example.com"),
        ("teacher", "olp.gv01@example.com"),
        ("sv01", "olp.sv01@example.com"),
        ("sv06", "olp.sv06@example.com"),
        ("sv10", "olp.sv10@example.com"),
        ("sv15", "olp.sv15@example.com"),
        ("sv19", "olp.sv19@example.com"),
        ("sv24", "olp.sv24@example.com"),
        ("sv25", "olp.sv25@example.com"),
        ("sv28", "olp.sv28@example.com"),
    ]:
        st, body = api_call("POST", "/auth/login", payload={"identifier": email, "password": DEMO_PASS})
        assert st == 200, f"Login failed for {email}: {st} {body}"
        out[role] = body["access_token"]
    return out


@pytest.fixture(scope="session")
def course_ids() -> dict[str, str]:
    return {
        "IT301": str(oid("course:IT301:OLP01")),
        "IT201": str(p1id("course:IT201:OLP01")),
        "IT401": str(p1id("course:IT401:OLP01")),
    }
