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

"""Capture a public GitHub repository as a bounded immutable ZIP snapshot."""

from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
from urllib.parse import quote, urlparse
import httpx


MAX_GITHUB_SNAPSHOT_BYTES = 100 * 1024 * 1024


class GitHubSnapshotError(ValueError):
    """The repository cannot be validated or safely snapshotted."""


@dataclass(frozen=True)
class GitHubSnapshot:
    repo_url: str
    commit_sha: str
    file_path: str
    byte_size: int
    sha256_checksum: str


def parse_public_github_repo(repo_url: str) -> tuple[str, str]:
    parsed = urlparse(repo_url.strip())
    if parsed.scheme != "https" or parsed.hostname != "github.com" or parsed.query or parsed.fragment:
        raise GitHubSnapshotError("Chỉ chấp nhận URL kho GitHub công khai dùng HTTPS.")
    parts = [part for part in parsed.path.strip("/").split("/") if part]
    if len(parts) != 2:
        raise GitHubSnapshotError("URL kho GitHub cần có dạng https://github.com/{owner}/{repo}.")
    owner, repo = parts
    if repo.endswith(".git"):
        repo = repo[:-4]
    if not owner or not repo or any(char in owner + repo for char in ("\\", "..")):
        raise GitHubSnapshotError("Tên owner hoặc repository không hợp lệ.")
    return owner, repo


async def create_github_snapshot(repo_url: str, destination: str) -> GitHubSnapshot:
    """Resolve HEAD, stream its ZIP archive, and checksum the captured bytes."""
    owner, repo = parse_public_github_repo(repo_url)
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "ADLAS-Submission-Snapshot"}
    api_base = f"https://api.github.com/repos/{owner}/{repo}"
    target = Path(destination)
    target.parent.mkdir(parents=True, exist_ok=True)
    temp_path = target.with_suffix(target.suffix + ".part")

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(20.0, read=60.0), follow_redirects=True) as client:
            repo_response = await client.get(api_base, headers=headers)
            if repo_response.status_code != 200:
                raise GitHubSnapshotError("Kho GitHub không tồn tại hoặc không công khai.")
            branch = repo_response.json().get("default_branch")
            if not branch:
                raise GitHubSnapshotError("Kho GitHub chưa có nhánh mặc định.")
            commit_response = await client.get(f"{api_base}/commits/{quote(branch, safe='')}", headers=headers)
            if commit_response.status_code != 200:
                raise GitHubSnapshotError("Không xác định được commit hiện tại của kho GitHub.")
            commit_sha = str(commit_response.json().get("sha", ""))
            if not commit_sha or len(commit_sha) > 64:
                raise GitHubSnapshotError("GitHub trả về commit SHA không hợp lệ.")

            digest = hashlib.sha256()
            byte_size = 0
            async with client.stream("GET", f"{api_base}/zipball/{commit_sha}", headers=headers) as response:
                if response.status_code != 200:
                    raise GitHubSnapshotError("Không tải được snapshot của kho GitHub.")
                with temp_path.open("wb") as output:
                    async for chunk in response.aiter_bytes(1024 * 1024):
                        byte_size += len(chunk)
                        if byte_size > MAX_GITHUB_SNAPSHOT_BYTES:
                            raise GitHubSnapshotError("Snapshot GitHub vượt giới hạn 100 MB.")
                        output.write(chunk)
                        digest.update(chunk)
            if byte_size == 0:
                raise GitHubSnapshotError("Kho GitHub không có nội dung để chụp snapshot.")
            os.replace(temp_path, target)
            return GitHubSnapshot(
                repo_url=f"https://github.com/{owner}/{repo}",
                commit_sha=commit_sha,
                file_path=str(target),
                byte_size=byte_size,
                sha256_checksum=digest.hexdigest(),
            )
    except GitHubSnapshotError:
        temp_path.unlink(missing_ok=True)
        raise
    except (httpx.HTTPError, OSError, ValueError) as exc:
        temp_path.unlink(missing_ok=True)
        raise GitHubSnapshotError("Không thể tạo snapshot GitHub an toàn.") from exc


async def fetch_repo_commits(repo_url: str, max_pages: int = 10) -> list[dict]:
    """Fetch commit metadata across pages from public GitHub API so total counts are accurate."""
    try:
        owner, repo = parse_public_github_repo(repo_url)
    except GitHubSnapshotError:
        return []
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "ADLAS-Submission-Snapshot"}
    base_url = f"https://api.github.com/repos/{owner}/{repo}/commits"
    commits: list[dict] = []
    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            for page in range(1, max_pages + 1):
                resp = await client.get(f"{base_url}?per_page=100&page={page}", headers=headers)
                if resp.status_code != 200:
                    break
                items = resp.json()
                if not isinstance(items, list) or not items:
                    break
                for item in items:
                    if not isinstance(item, dict):
                        continue
                    commit_obj = item.get("commit") or {}
                    author_obj = commit_obj.get("author") or {}
                    msg = str(commit_obj.get("message") or "").splitlines()[0][:120]
                    commits.append({
                        "sha": str(item.get("sha") or "")[:7],
                        "author": str(author_obj.get("name") or (item.get("author") or {}).get("login") or "Unknown"),
                        "date": str(author_obj.get("date") or ""),
                        "message": msg,
                    })
                if len(items) < 100:
                    break
        return commits
    except (httpx.HTTPError, ValueError):
        return commits
