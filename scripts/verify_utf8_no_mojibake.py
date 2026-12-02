# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    ADLAS Team (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Verify that all source files decode cleanly as UTF-8 with no replacement/mojibake chars."""

from __future__ import annotations

import pathlib
import re
import sys

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
SCAN_ROOTS = ("backend/app", "frontend/src", "frontend/e2e", "scripts", "tests")
EXTENSIONS = {".py", ".ts", ".tsx", ".sql", ".css", ".html"}

CORRUPT_VI_PATTERN = re.compile(
    r"(?:\ufffd|\bLuu\s+(?:b\?n|thay)|\bT\?o\s+b|\bThi\?t\s+l\?p|\bb\?i\s+t\?p|\bH\?nh\s+th\?c|\bd\?i\s+v\?i|\bCh\?nh\s+s\?a)"
)


def main() -> int:
    failures: list[str] = []
    checked = 0

    for rel_root in SCAN_ROOTS:
        root = REPO_ROOT / rel_root
        if not root.exists():
            continue
        for path in sorted(root.rglob("*")):
            if not path.is_file() or path.suffix not in EXTENSIONS:
                continue
            if any(part in {"node_modules", "venv", ".git", "__pycache__", "dist"} for part in path.parts):
                continue
            checked += 1
            raw = path.read_bytes()
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError as exc:
                failures.append(f"[INVALID-UTF8] {path.relative_to(REPO_ROOT)} byte={exc.start}")
                continue

            if "\ufffd" in text:
                failures.append(f"[FFFD-CHAR] {path.relative_to(REPO_ROOT)} count={text.count(chr(0xfffd))}")
            elif CORRUPT_VI_PATTERN.search(text):
                match = CORRUPT_VI_PATTERN.search(text)
                failures.append(
                    f"[MOJIBAKE] {path.relative_to(REPO_ROOT)} sample={match.group(0)!r}"
                )

    print(f"Checked {checked} source files for UTF-8 and mojibake.")
    if failures:
        for item in failures:
            print(f"  {item}")
        return 1
    print("All source files passed UTF-8 integrity check.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
