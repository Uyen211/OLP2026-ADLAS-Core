# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Verify that every frontend API endpoint call matches a registered FastAPI route."""

from __future__ import annotations

import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

REPO_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = REPO_ROOT / "backend" if (REPO_ROOT / "backend").is_dir() else REPO_ROOT
FRONTEND_SRC = REPO_ROOT / "frontend" / "src"
API_PREFIX = "/api/v1"

CALL_PATTERN = re.compile(
    r"\b(httpRequest|httpDownloadBlob)\s*(?:<[^()]*?>|\s)*\(",
    re.MULTILINE,
)
STRING_CONST_PATTERN = re.compile(
    r"""\bconst\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(['"`])(.*?)\2""",
    re.DOTALL,
)
METHOD_PATTERN = re.compile(r"""method\s*:\s*["'](GET|POST|PUT|PATCH|DELETE)["']""")


@dataclass(frozen=True)
class ExtractedCall:
    file_path: Path
    line_no: int
    helper: str
    method: str
    raw_url: str
    full_url: str


@dataclass(frozen=True)
class BackendRoute:
    regex: re.Pattern[str]
    raw_path: str
    methods: set[str]


def _load_backend_routes() -> list[BackendRoute]:
    sys.path.insert(0, str(BACKEND_DIR))
    from fastapi.routing import APIRoute
    from app.main import app

    routes: list[BackendRoute] = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        pattern = re.escape(route.path)
        pattern = re.sub(r"\\\{[^}]+:path\\\}", ".+", pattern)
        pattern = re.sub(r"\\\{[^}]+\\\}", "[^/]+", pattern)
        routes.append(
            BackendRoute(
                regex=re.compile(f"^{pattern}$"),
                raw_path=route.path,
                methods=set(route.methods or {"GET"}),
            )
        )
    return routes


def _split_top_level_args(source: str, open_paren_idx: int) -> list[str]:
    args: list[str] = []
    current: list[str] = []
    depth_paren = 1
    depth_brace = 0
    depth_bracket = 0
    # Stack entries: ('"',) | ("'",) | ('`', brace_depth_when_opened)
    quote_stack: list[tuple[str, int]] = []
    escaped = False
    i = open_paren_idx + 1

    while i < len(source) and depth_paren > 0:
        ch = source[i]
        top_quote = quote_stack[-1][0] if quote_stack else None

        if escaped:
            current.append(ch)
            escaped = False
            i += 1
            continue

        if top_quote in ('"', "'"):
            current.append(ch)
            if ch == "\\":
                escaped = True
            elif ch == top_quote:
                quote_stack.pop()
            i += 1
            continue

        if top_quote == "`":
            tmpl_depth = quote_stack[-1][1]
            # Inside template literal text unless currently inside an interpolated ${...}
            if depth_brace == tmpl_depth:
                current.append(ch)
                if ch == "\\":
                    escaped = True
                elif ch == "`":
                    quote_stack.pop()
                elif ch == "$" and i + 1 < len(source) and source[i + 1] == "{":
                    current.append("{")
                    depth_brace += 1
                    i += 2
                    continue
                i += 1
                continue

        if ch in ('"', "'", "`"):
            quote_stack.append((ch, depth_brace))
            current.append(ch)
        elif ch == "(":
            depth_paren += 1
            current.append(ch)
        elif ch == ")":
            depth_paren -= 1
            if depth_paren == 0:
                break
            current.append(ch)
        elif ch == "{":
            depth_brace += 1
            current.append(ch)
        elif ch == "}":
            depth_brace = max(0, depth_brace - 1)
            current.append(ch)
        elif ch == "[":
            depth_bracket += 1
            current.append(ch)
        elif ch == "]":
            depth_bracket = max(0, depth_bracket - 1)
            current.append(ch)
        elif ch == "," and depth_paren == 1 and depth_brace == 0 and depth_bracket == 0 and not quote_stack:
            args.append("".join(current).strip())
            current = []
            i += 1
            continue
        else:
            current.append(ch)
        i += 1

    tail = "".join(current).strip()
    if tail:
        args.append(tail)
    return args


def _strip_query_expression(expr: str) -> str:
    expr = re.sub(r"\$\{(?:queryString|qs|query)\}$", "", expr)
    expr = re.sub(r"\$\{buildExportQuery\([^)]*\)\}$", "", expr)
    expr = re.sub(r"\$\{[^}]+\?\s*`[^`]*`\s*:\s*['\"`]['\"`]\}", "", expr)
    expr = re.sub(r"`\s*\+\s*\([^)]+\)\s*$", "", expr)
    expr = expr.split("?", 1)[0]
    return expr


def _resolve_url_expr(expr: str, consts: dict[str, str]) -> str | None:
    text = expr.strip()
    if text in consts:
        text = f"`{consts[text]}`"

    # Handle ternary trailing suffix e.g. `/courses${qs ? `?${qs}` : ""}` inside backticks cleanly
    if (text.startswith('"') and text.endswith('"')) or (
        text.startswith("'") and text.endswith("'")
    ) or (text.startswith("`") and text.endswith("`")):
        inner = text[1:-1]
    elif "+" in text:
        parts = [p.strip() for p in text.split("+")]
        resolved_parts: list[str] = []
        for part in parts:
            if part in consts:
                resolved_parts.append(consts[part])
            elif len(part) >= 2 and part[0] in ("'", '"', "`") and part[-1] == part[0]:
                resolved_parts.append(part[1:-1])
            elif part.startswith("(") and "?" in part:
                continue
            else:
                resolved_parts.append("PARAM")
        inner = "".join(resolved_parts)
    else:
        return None

    for name, val in consts.items():
        inner = inner.replace(f"${{{name}}}", val)
    # Remove conditional query expression like ${qs ? `?${qs}` : ""} with balanced check
    inner = re.sub(r"\$\{[A-Za-z_][A-Za-z0-9_]*\s*\?\s*`\?[^`]*`\s*:\s*\"\"\}", "", inner)
    inner = _strip_query_expression(inner)
    inner = re.sub(r"\$\{[^}]+\}", "PARAM", inner)
    return inner


def _extract_calls_from_file(path: Path) -> tuple[list[ExtractedCall], list[str]]:
    content = path.read_text(encoding="utf-8", errors="replace")
    consts: dict[str, str] = {}
    for m in STRING_CONST_PATTERN.finditer(content):
        name, val = m.group(1), m.group(3)
        if "/" in val:
            consts[name] = val

    calls: list[ExtractedCall] = []
    warnings: list[str] = []

    for match in CALL_PATTERN.finditer(content):
        helper = match.group(1)
        open_idx = match.end() - 1
        args = _split_top_level_args(content, open_idx)
        if not args:
            continue
        url_path = _resolve_url_expr(args[0], consts)
        line_no = content.count("\n", 0, match.start()) + 1
        if url_path is None:
            warnings.append(f"{path.relative_to(REPO_ROOT)}:{line_no} skipped dynamic expr: {args[0]}")
            continue

        method = "GET"
        if len(args) >= 2:
            m_match = METHOD_PATTERN.search(args[1])
            if m_match:
                method = m_match.group(1)

        if url_path.startswith("http://") or url_path.startswith("https://"):
            continue
        normalized = url_path if url_path.startswith("/") else f"/{url_path}"
        full_url = f"{API_PREFIX}{normalized}"
        calls.append(
            ExtractedCall(
                file_path=path,
                line_no=line_no,
                helper=helper,
                method=method,
                raw_url=normalized,
                full_url=full_url,
            )
        )
    return calls, warnings


def _iter_frontend_files() -> Iterable[Path]:
    for root, _, files in os.walk(FRONTEND_SRC):
        for fname in files:
            if not fname.endswith((".ts", ".tsx")):
                continue
            if ".test." in fname:
                continue
            fpath = Path(root) / fname
            if fpath.name == "httpClient.ts":
                continue
            yield fpath


def main() -> int:
    routes = _load_backend_routes()
    all_calls: list[ExtractedCall] = []
    warnings: list[str] = []

    for fpath in sorted(_iter_frontend_files()):
        calls, file_warnings = _extract_calls_from_file(fpath)
        all_calls.extend(calls)
        warnings.extend(file_warnings)

    errors: list[str] = []
    for call in all_calls:
        rel = call.file_path.relative_to(REPO_ROOT)
        if call.raw_url.startswith("/api/v1") or call.full_url.startswith("/api/v1/api/v1"):
            errors.append(
                f"[DOUBLE-PREFIX] {rel}:{call.line_no} {call.method} {call.full_url} (raw='{call.raw_url}')"
            )
            continue

        matching = [r for r in routes if r.regex.match(call.full_url)]
        if not matching:
            errors.append(
                f"[NOT-FOUND] {rel}:{call.line_no} {call.method} {call.full_url}"
            )
            continue

        if not any(call.method in r.methods for r in matching):
            allowed = sorted({m for r in matching for m in r.methods})
            errors.append(
                f"[METHOD-MISMATCH] {rel}:{call.line_no} {call.method} {call.full_url} (allowed={allowed})"
            )

    print(
        f"Checked {len(all_calls)} frontend API calls against {len(routes)} FastAPI routes "
        f"({len(warnings)} dynamic skipped)."
    )
    if warnings:
        for w in warnings:
            print(f"  WARN: {w}")
    if errors:
        print(f"Found {len(errors)} FE-BE contract error(s):")
        for err in errors:
            print(f"  {err}")
        return 1

    print("All checked FE-BE API endpoints and methods match FastAPI routes.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
