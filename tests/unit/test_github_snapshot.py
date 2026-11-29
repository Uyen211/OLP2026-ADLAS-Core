# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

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
