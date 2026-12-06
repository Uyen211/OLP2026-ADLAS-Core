# A!HOC - Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Pure-Python repository structure, naming, junk, and commit-sampling auditor."""

from collections import defaultdict
import fnmatch
import os
import re
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

DEFAULT_FORBIDDEN_DIRS = {"node_modules", "__pycache__", "dist", "build", ".venv", "venv"}
DEFAULT_FORBIDDEN_FILES = {".env", ".env.local", ".DS_Store"}
DEFAULT_FORBIDDEN_EXTS = {".log", ".pyc"}
CODE_EXTENSIONS = {".py", ".ts", ".tsx", ".js", ".jsx", ".java", ".cpp", ".c"}
SPECIAL_FILENAMES = {"__init__", "README", "Dockerfile", "Makefile", "LICENSE"}

NAMING_PATTERNS = {
    "snake_case": re.compile(r"^[a-z][a-z0-9_]*$"),
    "kebab-case": re.compile(r"^[a-z][a-z0-9-]*$"),
    "camelCase": re.compile(r"^[a-z][A-Za-z0-9]*$"),
    "PascalCase": re.compile(r"^[A-Z][A-Za-z0-9]*$"),
}


def extract_repo_name(repo_url: Optional[str]) -> str:
    if not repo_url:
        return ""
    parsed = urlparse(repo_url.strip())
    parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(parts) < 2:
        return ""
    name = parts[1]
    return name[:-4] if name.endswith(".git") else name


def check_repo_name(repo_url: Optional[str], pattern: Optional[str]) -> Dict[str, Any]:
    repo_name = extract_repo_name(repo_url)
    if not pattern or not pattern.strip():
        return {"enabled": False, "passed": True, "repo_name": repo_name, "pattern": None}
    try:
        matched = bool(re.fullmatch(pattern.strip(), repo_name))
    except re.error:
        matched = repo_name.startswith(pattern.strip())
    return {"enabled": True, "passed": matched, "repo_name": repo_name, "pattern": pattern.strip()}


def _resolve_repo_root(unpacked_dir: str) -> str:
    """GitHub zipball extracts into a single top-level {owner}-{repo}-{sha} folder."""
    if not os.path.isdir(unpacked_dir):
        return unpacked_dir
    entries = [e for e in os.listdir(unpacked_dir) if not e.startswith("__MACOSX")]
    if len(entries) == 1:
        candidate = os.path.join(unpacked_dir, entries[0])
        if os.path.isdir(candidate):
            return candidate
    return unpacked_dir


def audit_unpacked_directory(unpacked_dir: str, rules: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    rules = rules or {}
    root = _resolve_repo_root(unpacked_dir)
    required = [str(item).strip() for item in (rules.get("required_structure") or []) if str(item).strip()]
    present: List[str] = []
    missing: List[str] = []

    for item in required:
        rel = item.rstrip("/")
        target = os.path.join(root, rel)
        exists = os.path.isdir(target) if item.endswith("/") else os.path.exists(target)
        (present if exists else missing).append(item)

    naming_mode = str(rules.get("file_naming_convention") or "NONE").strip()
    custom_pattern = str(rules.get("file_naming_pattern") or "").strip()
    naming_regex = NAMING_PATTERNS.get(naming_mode)
    custom_globs = (
        [p.strip() for p in custom_pattern.split(",") if p.strip()]
        if naming_mode == "CUSTOM" and custom_pattern and not custom_pattern.startswith("^")
        else []
    )
    custom_regex = None
    if naming_mode == "CUSTOM" and custom_pattern.startswith("^"):
        try:
            custom_regex = re.compile(custom_pattern)
        except re.error:
            custom_regex = None
    checked_files = 0
    naming_violations: List[str] = []
    junk_found: List[str] = []

    for cur_root, dirs, files in os.walk(root):
        rel_dir = os.path.relpath(cur_root, root)
        kept_dirs: List[str] = []
        for d in dirs:
            if d == ".git":
                continue
            rel_d = d if rel_dir == "." else f"{rel_dir}/{d}".replace("\\", "/")
            if d in DEFAULT_FORBIDDEN_DIRS:
                junk_found.append(f"{rel_d}/")
            else:
                kept_dirs.append(d)
        dirs[:] = kept_dirs

        for fname in files:
            rel_f = fname if rel_dir == "." else f"{rel_dir}/{fname}".replace("\\", "/")
            stem, ext = os.path.splitext(fname)
            if fname in DEFAULT_FORBIDDEN_FILES or ext.lower() in DEFAULT_FORBIDDEN_EXTS:
                junk_found.append(rel_f)
                continue
            if ext.lower() in CODE_EXTENSIONS and stem not in SPECIAL_FILENAMES:
                if naming_mode == "CUSTOM" and (custom_regex or custom_globs):
                    checked_files += 1
                    matched = (
                        bool(custom_regex.fullmatch(fname))
                        if custom_regex
                        else any(fnmatch.fnmatch(fname, g) or fnmatch.fnmatch(rel_f, g) for g in custom_globs)
                    )
                    if not matched and len(naming_violations) < 15:
                        naming_violations.append(rel_f)
                elif naming_regex:
                    checked_files += 1
                    if not naming_regex.fullmatch(stem) and len(naming_violations) < 15:
                        naming_violations.append(rel_f)

    return {
        "required_structure": {"present": present, "missing": missing},
        "file_naming": {
            "convention": naming_mode,
            "checked_count": checked_files,
            "violations": naming_violations,
        },
        "junk_found": sorted(set(junk_found))[:20],
    }


def sample_commits_by_author(commits: List[Dict[str, Any]], max_per_author: int = 9) -> Dict[str, Any]:
    """Count total commits and commit counts per author."""
    counts: Dict[str, int] = defaultdict(int)
    for c in commits:
        author = str(c.get("author") or "Unknown").strip()
        counts[author] += 1

    authors_summary = [
        {"author": author, "commit_count": count}
        for author, count in sorted(counts.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return {"total_commits": len(commits), "authors": authors_summary}


async def run_submission_repo_audit(
    archive_path: Optional[str],
    git_repo_url: Optional[str],
    rules: Optional[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Run repo audit ONLY when student submits a Git link AND instructor enabled repo_rules."""
    if not git_repo_url or not rules or not rules.get("enabled"):
        return None
    import asyncio
    import shutil
    from app.modules.assessment.github_snapshot import fetch_repo_commits
    from app.modules.assessment.ingestion.digest_builder import UniversalDigestBuilder

    name_check = check_repo_name(git_repo_url, (rules or {}).get("repo_name_pattern"))
    dir_audit: Dict[str, Any] = {
        "required_structure": {"present": [], "missing": []},
        "file_naming": {"convention": "NONE", "checked_count": 0, "violations": []},
        "junk_found": [],
    }
    if archive_path and os.path.isfile(archive_path):
        ext = os.path.splitext(archive_path)[1].lower()
        if ext in {".zip", ".tar", ".gz", ".tgz"}:
            builder = UniversalDigestBuilder()
            unpacked = None
            try:
                unpacked = await asyncio.to_thread(builder._safe_extract_archive, archive_path, ext)
                dir_audit = await asyncio.to_thread(audit_unpacked_directory, unpacked, rules)
            except Exception:
                pass
            finally:
                if unpacked:
                    await asyncio.to_thread(shutil.rmtree, unpacked, True)

    commits = await fetch_repo_commits(git_repo_url) if git_repo_url else []
    commit_stats = sample_commits_by_author(commits)
    return {
        "repo_url": git_repo_url,
        "repo_name_check": name_check,
        **dir_audit,
        "commit_stats": commit_stats,
    }
