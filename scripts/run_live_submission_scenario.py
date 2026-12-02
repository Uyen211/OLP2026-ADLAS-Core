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

"""Submit one real DOCX through the running ADLAS API for live AI/Viva verification.

This is an explicit test-data creator. It only uses public application APIs, creates
one version with a random idempotency key, and does not create or write grades.
"""

from __future__ import annotations

import json
import os
import uuid
import zipfile
from io import BytesIO
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def api(method: str, path: str, token: str | None = None, payload: dict | None = None):
    base = os.environ.get("ADLAS_API_BASE_URL", "http://localhost:8080").rstrip("/")
    headers = {"Accept": "application/json"}
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload).encode("utf-8")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    try:
        with urlopen(Request(f"{base}{path}", data=body, headers=headers, method=method), timeout=90) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {path} returned HTTP {exc.code}: {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"API unavailable: {exc.reason}") from exc


def make_docx() -> bytes:
    """Build a small, valid DOCX fixture with substantive, human-authored test text."""
    paragraphs = [
        "Parser regression test: streaming CSV normalization and error reporting",
        "Objective. The parser reads comma-separated records with quoted fields and returns normalized values while preserving source row numbers.",
        "Design. A state machine tracks whether the cursor is inside a quoted field. A comma separates fields only outside quotes. Doubled quote characters inside a quoted field are decoded as one literal quote.",
        "Validation. The parser rejects an unterminated quoted field and reports the original row and byte offset. It accepts a trailing newline and preserves empty fields between adjacent delimiters.",
        "Complexity. Parsing is linear in the input length. The implementation stores the current record and emits it when a newline is reached outside quotes.",
        "Tests. Cases cover an ordinary row, an embedded comma, an escaped quote, an empty field, a trailing newline, and a malformed final row. A regression test confirms that an error in row four does not report row three.",
        "Tradeoff. The parser processes one file in memory for this assignment. A production stream would emit records incrementally and impose a maximum field size.",
        "Conclusion. The accepted behavior is determined by the state transitions, not by a precomputed answer table. The test suite checks both parsed values and source locations.",
    ]
    esc = lambda value: (value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))
    body = "".join(f"<w:p><w:r><w:t xml:space=\"preserve\">{esc(p)}</w:t></w:r></w:p>" for p in paragraphs)
    entries = {
        "[Content_Types].xml": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/></Types>",
        "_rels/.rels": "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>",
        "word/document.xml": f"<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>{body}<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/></w:sectPr></w:body></w:document>",
    }
    stream = BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as docx:
        for name, content in entries.items():
            docx.writestr(name, content.encode("utf-8"))
    return stream.getvalue()


def upload_docx(token: str, filename: str, content: bytes) -> dict:
    base = os.environ.get("ADLAS_API_BASE_URL", "http://localhost:8080").rstrip("/")
    boundary = f"----adlas-{uuid.uuid4().hex}"
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
        "Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\n\r\n"
    ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
    req = Request(
        f"{base}/api/v1/assessments/upload",
        data=body,
        headers={"Accept": "application/json", "Authorization": f"Bearer {token}", "Content-Type": f"multipart/form-data; boundary={boundary}"},
        method="POST",
    )
    try:
        with urlopen(req, timeout=90) as response:
            return json.loads(response.read())
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"DOCX upload returned HTTP {exc.code}: {detail}") from exc


def main() -> int:
    email, password = os.environ.get("ADLAS_SHOWCASE_EMAIL"), os.environ.get("ADLAS_SHOWCASE_PASSWORD")
    assignment_id = os.environ.get("ADLAS_SHOWCASE_ASSIGNMENT_ID")
    milestone_id = os.environ.get("ADLAS_SHOWCASE_MILESTONE_ID")
    if not all((email, password, assignment_id, milestone_id)):
        raise RuntimeError("Set showcase credentials, assignment ID, and Viva milestone ID in environment variables.")

    login = api("POST", "/api/v1/auth/login", payload={"identifier": email, "password": password})
    token = login.get("access_token")
    if not token:
        raise RuntimeError("Login API returned no access token.")

    pledge_path = f"/api/v1/assessments/assignments/{assignment_id}/integrity-pledge"
    pledge = api("GET", pledge_path, token)
    if not pledge.get("signed"):
        pledge = api("POST", pledge_path, token, {
            "accepted": True,
            "self_contribution_pct": 100,
            "tools_used": [],
            "usage_description": "Không sử dụng công cụ AI để tạo nội dung bài nộp thử nghiệm này.",
        })

    filename = f"adlas-live-api-{uuid.uuid4().hex[:8]}.docx"
    uploaded = upload_docx(token, filename, make_docx())
    idempotency_key = str(uuid.uuid4())
    submission = api("POST", f"/api/v1/assessments/assignments/{assignment_id}/submissions", token, {
        "project_title": "Live API submission: parser regression evidence",
        "artifacts": [{"artifact_type": "FILE", "url": uploaded["file_url"], "file_name": filename}],
        "milestone_id": milestone_id,
        "idempotency_key": idempotency_key,
        "ai_disclosure": {
            "self_contribution_pct": 100,
            "tools_used": [],
            "usage_description": "Không sử dụng công cụ AI để tạo nội dung bài nộp thử nghiệm này.",
        },
        "is_pledge_signed": True,
    })
    print(json.dumps({
        "result": "SUBMITTED",
        "submission_id": submission["id"],
        "assignment_id": assignment_id,
        "milestone_id": milestone_id,
        "version": submission.get("version"),
        "status": submission.get("status"),
        "artifact_count": len(submission.get("artifacts") or []),
        "upload_bytes": uploaded.get("byte_size"),
        "sha256": uploaded.get("sha256_checksum"),
        "idempotency_key": idempotency_key,
        "pledge_was_already_signed": bool(pledge.get("signed")),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
