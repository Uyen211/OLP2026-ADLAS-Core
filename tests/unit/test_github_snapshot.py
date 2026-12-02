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

import pytest

from app.modules.assessment.github_snapshot import GitHubSnapshotError, parse_public_github_repo


def test_parse_public_github_repo_normalizes_git_suffix():
    assert parse_public_github_repo("https://github.com/adlas/course-project.git") == (
        "adlas",
        "course-project",
    )


@pytest.mark.parametrize(
    "url",
    [
        "http://github.com/adlas/project",
        "https://github.com/adlas/project/tree/main",
        "https://github.com/adlas/project?tab=readme",
        "https://github.com.evil.example/adlas/project",
    ],
)
def test_parse_public_github_repo_rejects_noncanonical_or_unsafe_urls(url):
    with pytest.raises(GitHubSnapshotError):
        parse_public_github_repo(url)
