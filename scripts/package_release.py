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

"""Build open-format .tar.gz source release archive and optionally verify clean-room extraction."""

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile

EXCLUDE_DIRS = {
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

EXCLUDE_FILES = {
    ".env",
    ".env.local",
    "frontend_licenses.csv",
}


def build_tarball(root: Path, output_path: Path, prefix: str) -> int:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with tarfile.open(output_path, "w:gz") as tf:
        for dp, dn, fn in os.walk(root):
            dn[:] = sorted(d for d in dn if d not in EXCLUDE_DIRS)
            for fname in sorted(fn):
                if fname in EXCLUDE_FILES or fname.endswith((".tar.gz", ".zip", ".pyc")):
                    continue
                full = Path(dp) / fname
                rel = full.relative_to(root)
                arcname = f"{prefix}/{rel.as_posix()}"
                tf.add(full, arcname=arcname, recursive=False)
                count += 1
    return count


def verify_clean_room(tar_path: Path, prefix: str) -> None:
    tmp_dir = Path(tempfile.mkdtemp(prefix="adlas-clean-room-"))
    try:
        with tarfile.open(tar_path, "r:gz") as tf:
            tf.extractall(tmp_dir, filter="data")
        extracted = tmp_dir / prefix
        if not (extracted / "LICENSE").is_file():
            raise RuntimeError("Missing LICENSE in clean-room archive")
        if not (extracted / "README.md").is_file():
            raise RuntimeError("Missing README.md in clean-room archive")
        res = subprocess.run(
            [sys.executable, str(extracted / "scripts" / "verify_copyright_headers.py")],
            capture_output=True,
            text=True,
            check=False,
        )
        if res.returncode != 0:
            raise RuntimeError(f"SPDX check failed in clean-room:\n{res.stdout}\n{res.stderr}")
        print(f"Clean-room verification PASSED at {extracted}: {res.stdout.strip()}")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Package ADLAS open-format .tar.gz release.")
    parser.add_argument("--version", default="v1.0.0", help="Release tag version (default: v1.0.0)")
    parser.add_argument("--out-dir", default="dist", help="Output directory for tarball")
    parser.add_argument("--verify-clean-room", action="store_true", help="Extract and verify archive in clean temp dir")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    prefix = f"adlas-core-{args.version}"
    out_path = Path(args.out_dir)
    if not out_path.is_absolute():
        out_path = root / out_path
    tar_path = out_path / f"{prefix}.tar.gz"

    count = build_tarball(root, tar_path, prefix)
    size_mb = tar_path.stat().st_size / (1024 * 1024)
    print(f"Built {tar_path} ({count} files, {size_mb:.2f} MB)")

    if args.verify_clean_room:
        verify_clean_room(tar_path, prefix)
    return 0


if __name__ == "__main__":
    sys.exit(main())
