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

"""Answer generated Viva questions for a controlled Docker acceptance scenario."""

from __future__ import annotations

import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def api(method: str, path: str, token: str | None = None, payload: dict | None = None):
    base = os.environ.get("ADLAS_API_BASE_URL", "http://localhost:8080").rstrip("/")
    headers = {"Accept": "application/json"}
    body = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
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


ANSWERS = (
    "Em tạo một bản ghi lỗi có dấu ngoặc kép mở ở dòng ba nhưng không được đóng trước khi gặp xuống dòng. Trước đó em cho bộ phân tích đọc ba dòng hợp lệ để giữ bộ đếm nguồn ở giá trị ba, sau đó đưa bản ghi lỗi vào dòng bốn. Bài kiểm thử kiểm tra cả mã lỗi lẫn vị trí dòng trả về, nên nếu trạng thái parser giữ nhầm vị trí trước đó thì kỳ vọng dòng bốn sẽ thất bại và báo rõ lỗi lệch một dòng.",
    "Em chuẩn bị một tệp có ba hàng hợp lệ trước hàng lỗi thứ tư, rồi cố ý để trường có dấu ngoặc kép chưa đóng trong hàng cuối. Em kiểm tra giá trị row number trên lỗi phải bằng bốn và đối chiếu với vị trí bắt đầu của hàng đó trong đầu vào. Em cũng chạy riêng trường hợp ba hàng để chắc bộ đếm không tăng sớm khi chỉ gặp dấu phân cách. Như vậy phép thử bắt được cả lỗi giữ số hàng cũ lẫn lỗi tăng số hàng hai lần.",
    "Khi trạng thái parser đang ở bên trong trường được bọc ngoặc kép, gặp hai ký tự ngoặc kép liên tiếp thì nó tiêu thụ cả cặp và thêm một ký tự ngoặc kép vào giá trị trường. Nó không chuyển sang trạng thái bên ngoài dấu ngoặc ở ký tự đầu tiên. Chỉ khi gặp một dấu ngoặc kép đơn đóng trường thì dấu phẩy hoặc xuống dòng kế tiếp mới được xem là dấu phân cách. Vì thế giá trị như một trích dẫn có dấu phẩy vẫn nằm nguyên trong cùng trường.",
)


def answer_for(question: str) -> str:
    normalized = question.casefold()
    if "ngoặc kép đôi" in normalized or "trường được bọc" in normalized:
        return ANSWERS[2]
    if "dòng 4" in normalized or "dòng bốn" in normalized:
        return ANSWERS[1]
    return ANSWERS[0]


def main() -> int:
    submission_id = os.environ.get("ADLAS_SHOWCASE_SUBMISSION_ID")
    emails = [item.strip() for item in os.environ.get("ADLAS_VIVA_STUDENT_EMAILS", "").split(",") if item.strip()]
    password = os.environ.get("ADLAS_VIVA_PASSWORD")
    if not submission_id or not emails or not password:
        raise RuntimeError("Set submission ID, comma-separated Viva student emails, and their test password in environment variables.")

    results = []
    for email in emails:
        login = api("POST", "/api/v1/auth/login", payload={"identifier": email, "password": password})
        token = login.get("access_token")
        if not token:
            raise RuntimeError(f"Login did not return an access token for {email}.")
        start = api("POST", f"/api/v1/assessments/submissions/{submission_id}/viva/start", token, {})
        question = start.get("question") or {}
        question_id = question.get("id")
        question_text = question.get("question_text") or ""
        if not question_id or not question_text:
            raise RuntimeError(f"Viva API returned no active generated question for {email}.")
        answer = answer_for(question_text)
        response = api("POST", f"/api/v1/assessments/submissions/{submission_id}/viva/answers", token, {
            "question_id": question_id,
            "answer_text": answer,
            "time_spent_seconds": 94,
        })
        if not response.get("is_completed"):
            raise RuntimeError(f"Viva API did not complete the one-question session for {email}: {response}")
        results.append({
            "email": email,
            "question": question_text,
            "answer_word_count": len(answer.split()),
            "status": response.get("status"),
            "completed": response.get("is_completed"),
        })

    print(json.dumps({"result": "PASS", "submission_id": submission_id, "test_answers_are_scripted": True, "members": results}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"Viva acceptance failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
