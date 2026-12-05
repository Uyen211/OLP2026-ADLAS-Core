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

import argparse
import os
import re
import sys
from pathlib import Path

SKIP_DIRS = {
    ".git",
    ".audit",
    "_ref_SmartAir-City",
    ".venv",
    "venv",
    "node_modules",
    "__pycache__",
    ".pytest_cache",
    ".ruff_cache",
    "dist",
    "build",
    "test-results",
    "playwright-report",
}

HASH_EXTS = (".py", ".sh")
HASH_NAMES = {"Dockerfile", "Makefile", "kong.yml", "docker-compose.yml"}
SLASH_EXTS = (".ts", ".tsx", ".js", ".mjs", ".cjs")
CSS_EXTS = (".css",)
HTML_EXTS = (".html",)
SQL_EXTS = (".sql",)

COMMON_LINES = [
    "A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform",
    "Core Architecture: DX-OS Open-Core | Framework: EBAF",
    "SPDX-License-Identifier: MIT",
    "@version   1.0.0",
    "@author    TLU-TNU (Thuy Loi University - OLP 2026)",
    "@copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track",
    "@license   MIT License (see LICENSE file in root directory)",
    "@see       https://github.com/Uyen211/OLP2026-ADLAS-Core",
    "This software is open-source under the MIT License for unrestricted educational reuse.",
]


def _build_header(style: str, is_sql_data: bool = False) -> str:
    lines = list(COMMON_LINES)
    if is_sql_data:
        lines.insert(3, "@data-license CC-BY-4.0 (seed/sample data) | Schema: MIT")
    else:
        lines.insert(2, "")

    if style == "hash":
        body = "\n".join(f"# {ln}".rstrip() for ln in lines)
    elif style == "slash":
        body = "\n".join(f"// {ln}".rstrip() for ln in lines)
    elif style == "sql":
        body = "\n".join(f"-- {ln}".rstrip() for ln in lines)
    elif style == "css":
        inner = "\n".join(f" * {ln}".rstrip() for ln in lines)
        body = f"/*\n{inner}\n */"
    elif style == "html":
        inner = "\n".join(ln.rstrip() for ln in lines)
        body = f"<!--\n{inner}\n-->"
    else:
        raise ValueError(f"Unsupported style: {style}")
    return body + "\n\n"


def _get_style(path: Path) -> str | None:
    name = path.name
    if name in HASH_NAMES or name.endswith(HASH_EXTS):
        return "hash"
    if name.endswith(SLASH_EXTS):
        return "slash"
    if name.endswith(CSS_EXTS):
        return "css"
    if name.endswith(HTML_EXTS):
        return "html"
    if name.endswith(SQL_EXTS):
        return "sql"
    return None


def _strip_existing_header(lines: list[str], style: str) -> list[str]:
    """Strip any existing ADLAS copyright/SPDX block(s) at the top of a file."""
    while True:
        while lines and not lines[0].strip():
            lines = lines[1:]
        if not lines:
            return lines

        # Handle /* ... */ block comments in CSS/JS/TS and <!-- ... --> in HTML
        if style in ("css", "slash") and lines[0].lstrip().startswith("/*"):
            block = []
            j = 0
            while j < len(lines):
                block.append(lines[j])
                if "*/" in lines[j]:
                    break
                j += 1
            joined = "\n".join(block)
            if "A!HOC" in joined or "ADLAS" in joined or "SPDX-License-Identifier" in joined:
                lines = lines[j + 1 :]
                continue
            return lines

        if style == "html" and lines[0].lstrip().startswith("<!--"):
            block = []
            j = 0
            while j < len(lines):
                block.append(lines[j])
                if "-->" in lines[j]:
                    break
                j += 1
            joined = "\n".join(block)
            if "A!HOC" in joined or "ADLAS" in joined or "SPDX-License-Identifier" in joined:
                lines = lines[j + 1 :]
                continue
            return lines

        if style in ("css", "html"):
            return lines

        prefix = {"hash": "#", "slash": "//", "sql": "--"}[style]
        j = 0
        saw_adlas_or_spdx = False
        while j < len(lines) and j < 20:
            stripped = lines[j].lstrip()
            if not stripped.startswith(prefix):
                break
            if any(
                k in stripped
                for k in (
                    "A!HOC",
                    "ADLAS",
                    "SPDX-License-Identifier",
                    "Copyright",
                    "@license",
                    "@author",
                    "@version",
                    "@see",
                    "@copyright",
                    "@data-license",
                    "open-source",
                    "DX-OS",
                )
            ):
                saw_adlas_or_spdx = True
                j += 1
            elif stripped == prefix or stripped == f"{prefix} ":
                if saw_adlas_or_spdx:
                    j += 1
                else:
                    break
            else:
                break

        if saw_adlas_or_spdx:
            lines = lines[j:]
            continue
        return lines


def check_file(path: Path) -> bool:
    try:
        head = "\n".join(path.read_text(encoding="utf-8", errors="ignore").splitlines()[:25])
    except Exception:
        return False
    return (
        "SPDX-License-Identifier: MIT" in head
        and "@copyright (c) 2026 TLU-TNU" in head
        and "https://github.com/Uyen211/OLP2026-ADLAS-Core" in head
    )


def fix_file(path: Path, style: str, is_sql_data: bool) -> bool:
    raw = path.read_text(encoding="utf-8", errors="ignore")
    bom = "\ufeff" if raw.startswith("\ufeff") else ""
    if bom:
        raw = raw[1:]

    lines = raw.splitlines()
    shebang = ""
    if lines and lines[0].startswith("#!"):
        shebang = lines[0] + "\n"
        lines = lines[1:]
        while lines and not lines[0].strip():
            lines = lines[1:]

    if style == "html" and lines and lines[0].lstrip().lower().startswith("<!doctype"):
        doctype = lines[0]
        rest = _strip_existing_header(lines[1:], style)
        remaining = [doctype] + rest
    else:
        remaining = _strip_existing_header(lines, style)
    new_header = _build_header(style, is_sql_data=is_sql_data)
    body = "\n".join(remaining)
    if body and not body.endswith("\n"):
        body += "\n"
    updated = bom + shebang + new_header + body
    if updated != (bom + raw):
        path.write_text(updated, encoding="utf-8", newline="\n")
        return True
    return False


def iter_target_files(root_dir: Path):
    for dp, dn, fn in os.walk(root_dir):
        dn[:] = sorted(d for d in dn if d not in SKIP_DIRS)
        for f in sorted(fn):
            p = Path(dp) / f
            style = _get_style(p)
            if style:
                yield p, style


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify and standardize SPDX/Copyright headers.")
    parser.add_argument("--fix", action="store_true", help="Standardize headers across all target files.")
    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parent.parent
    changed = 0
    missing = []

    for path, style in iter_target_files(root_dir):
        rel = str(path.relative_to(root_dir)).replace("\\", "/")
        is_sql_data = style == "sql" and ("init-scripts/" in rel or "migrations/" in rel)
        if args.fix:
            if fix_file(path, style, is_sql_data=is_sql_data):
                changed += 1
        if not check_file(path):
            missing.append(rel)

    if args.fix:
        print(f"Standardized headers in {changed} files.")

    if missing:
        print("Missing or non-standard SPDX headers in the following files:")
        for rel in missing:
            print(f"  - {rel}")
        return 1

    print("All source, SQL, and infra files passed 10-line SPDX and copyright verification.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
