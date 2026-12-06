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

"""Unit tests for pure-Python GitHub repository structure, naming, junk, and commit auditor."""

import os
import tempfile
from app.modules.assessment.ingestion.repo_auditor import (
    audit_unpacked_directory,
    check_repo_name,
    sample_commits_by_author,
)


def test_check_repo_name_pattern():
    res = check_repo_name("https://github.com/Uyen211/OLP2026-ADLAS-Core", r"^OLP2026-[A-Za-z0-9-]+$")
    assert res["enabled"] is True
    assert res["passed"] is True
    assert res["repo_name"] == "OLP2026-ADLAS-Core"

    bad = check_repo_name("https://github.com/Uyen211/random-repo", r"^OLP2026-.*$")
    assert bad["passed"] is False


def test_audit_unpacked_directory_detects_missing_naming_and_junk():
    with tempfile.TemporaryDirectory() as tmp:
        repo_root = os.path.join(tmp, "Uyen211-OLP2026-abc1234")
        os.makedirs(os.path.join(repo_root, "src"))
        os.makedirs(os.path.join(repo_root, "__pycache__"))
        with open(os.path.join(repo_root, "README.md"), "w", encoding="utf-8") as f:
            f.write("# Demo")
        with open(os.path.join(repo_root, ".env"), "w", encoding="utf-8") as f:
            f.write("SECRET=1")
        with open(os.path.join(repo_root, "src", "good_file.py"), "w", encoding="utf-8") as f:
            f.write("x = 1")
        with open(os.path.join(repo_root, "src", "BadCamelFile.py"), "w", encoding="utf-8") as f:
            f.write("x = 2")

        res = audit_unpacked_directory(tmp, {
            "required_structure": ["README.md", "src/", "docs/"],
            "file_naming_convention": "snake_case",
        })
        assert "README.md" in res["required_structure"]["present"]
        assert "src/" in res["required_structure"]["present"]
        assert "docs/" in res["required_structure"]["missing"]
        assert "src/BadCamelFile.py" in res["file_naming"]["violations"]
        assert "src/good_file.py" not in res["file_naming"]["violations"]
        assert ".env" in res["junk_found"]
        assert "__pycache__/" in res["junk_found"]


def test_sample_commits_by_author_counts_all_commits():
    commits = [
        {"sha": f"sha{i:04d}", "author": "Nguyen Van A", "date": f"2026-12-{i+1:02d}T10:00:00Z", "message": f"commit {i}"}
        for i in range(15)
    ] + [
        {"sha": "bbb1111", "author": "Tran Thi B", "date": "2026-12-05T10:00:00Z", "message": "init b"}
    ]
    res = sample_commits_by_author(commits)
    assert res["total_commits"] == 16
    assert len(res["authors"]) == 2
    assert res["authors"][0] == {"author": "Nguyen Van A", "commit_count": 15}
    assert res["authors"][1] == {"author": "Tran Thi B", "commit_count": 1}


def test_custom_file_naming_glob_and_regex():
    with tempfile.TemporaryDirectory() as tmp:
        os.makedirs(os.path.join(tmp, "src"))
        for fname in ["main.py", "user_service.py", "random.py"]:
            with open(os.path.join(tmp, "src", fname), "w", encoding="utf-8") as f:
                f.write("x = 1")
        res = audit_unpacked_directory(tmp, {
            "file_naming_convention": "CUSTOM",
            "file_naming_pattern": "main.py, *_service.py",
        })
        assert res["file_naming"]["violations"] == ["random.py"]
