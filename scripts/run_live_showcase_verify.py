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

"""Replayable, read/derive-only verification of an API-created grading showcase.

This script never inserts or updates data directly. It logs in through the auth API,
reads the saved submission/AI/Viva evidence, calls the gradebook recalculation API,
and checks the assignment's weighted contribution against an independent Decimal
oracle. Configure the environment variables documented in the error messages.
"""

from __future__ import annotations

import json
import hashlib
import os
import sys
from pathlib import Path
from decimal import Decimal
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
    req = Request(f"{base}{path}", data=body, headers=headers, method=method)
    try:
        with urlopen(req, timeout=60) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {path} returned HTTP {exc.code}: {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"API unavailable at {base}: {exc.reason}") from exc


def require(condition: bool, message: str) -> None:
    if not condition:
        raise RuntimeError(message)


def main() -> int:
    email = os.environ.get("ADLAS_SHOWCASE_EMAIL")
    password = os.environ.get("ADLAS_SHOWCASE_PASSWORD")
    submission_id = os.environ.get("ADLAS_SHOWCASE_SUBMISSION_ID")
    if not all((email, password, submission_id)):
        raise RuntimeError(
            "Set ADLAS_SHOWCASE_EMAIL, ADLAS_SHOWCASE_PASSWORD, and "
            "ADLAS_SHOWCASE_SUBMISSION_ID. No credentials or fixture scores are stored in this script."
        )

    login = api("POST", "/api/v1/auth/login", payload={"identifier": email, "password": password})
    token = login.get("access_token")
    require(bool(token), "Login API did not return an access token.")

    review = api("GET", f"/api/v1/assessments/submissions/{submission_id}/review", token)
    require(review.get("summary_status") == "COMPLETED", "The saved AI submission summary is not complete.")
    require(bool((review.get("ai_digest_summary") or "").strip()), "The saved AI summary is empty.")

    proposal = api("GET", f"/api/v1/gradebook/submissions/{submission_id}/ai-rubric-proposal", token)
    require(proposal and proposal.get("status") == "COMPLETED", "No completed AI rubric proposal is available.")
    require(bool(proposal.get("criteria")), "The AI rubric proposal has no criterion evidence.")
    require(all(
        item.get("action") in {"ACCEPTED", "EDITED"} and item.get("final_score") is not None
        for item in proposal["criteria"]
    ), "AI suggestion has not been explicitly accepted/edited by the instructor.")

    members = review.get("group_viva_members") or []
    require(bool(members), "Showcase submission does not contain per-member Viva sessions.")
    require(all(item.get("status") == "COMPLETED" for item in members), "At least one group member Viva is incomplete.")
    require(all(item.get("questions") and item.get("answers") for item in members), "A member Viva has no saved question/answer evidence.")

    course_id = review["course_id"]
    recalc = api("POST", f"/api/v1/gradebook/courses/{course_id}/recalculate", token)
    require(recalc.get("course_id") == course_id, "Recalculation response is for a different course.")

    beneficiaries = review.get("group_beneficiary_snapshot") or [{"student_id": review["student_id"]}]
    verified = []
    capture_evidence = []
    for beneficiary in beneficiaries:
        student_id = beneficiary.get("student_id") if isinstance(beneficiary, dict) else beneficiary
        require(bool(student_id), "Submission beneficiary snapshot contains no student ID.")
        breakdown = api(
            "GET",
            f"/api/v1/gradebook/courses/{course_id}/students/{student_id}/breakdown",
            token,
        )
        evidence = [
            (group, column)
            for group in breakdown.get("groups", [])
            for column in group.get("columns", [])
            if str(column.get("submission_id")) == str(submission_id)
        ]
        require(len(evidence) == 1, f"Expected one gradebook evidence row for member {student_id}, found {len(evidence)}.")
        group, column = evidence[0]
        raw = Decimal(str(column["raw_score"]))
        accepted_scores = [Decimal(str(item["final_score"])) for item in proposal["criteria"]]
        require(raw in accepted_scores, f"Member {student_id}: official source score {raw} does not match an accepted AI criterion.")
        maximum = Decimal(str(column["max_points"]))
        item_weight = Decimal(str(column["effective_weight_percent"]))
        group_weight = Decimal(str(group["weight_percent"]))
        category_weight = Decimal(str(group["category_weight_percent"]))
        expected = (raw / maximum * Decimal("10") * item_weight / Decimal("100")
                    * group_weight / Decimal("100") * category_weight / Decimal("100"))
        actual = Decimal(str(column["contribution_to_total"]))
        require(actual == expected, f"Member {student_id}: contribution {actual} != independent oracle {expected}.")
        require(column.get("is_missing") is False, f"Member {student_id}: source grade is still marked missing.")
        verified.append({
            "student_id": student_id,
            "official_score": str(raw),
            "source_submission_id": column.get("submission_id"),
            "item_weight_percent": str(item_weight),
            "category_weight_percent": str(category_weight),
            "expected_contribution": str(expected),
            "api_contribution": str(actual),
            "total_score_10": breakdown.get("total_score_10"),
            "is_provisional": breakdown.get("is_provisional"),
            "missing_columns_count": breakdown.get("missing_columns_count"),
        })

        capture_evidence.append({
            "member_index": len(capture_evidence) + 1,
            "accepted_source_score": str(raw),
            "expected_contribution": str(expected),
            "api_contribution": str(actual),
            "is_provisional": breakdown.get("is_provisional"),
            "missing_columns_count": breakdown.get("missing_columns_count"),
        })

    capture_members = []
    for index, member in enumerate(members, start=1):
        answers = member.get("answers") or {}
        answer_texts = [
            str(item.get("answer_text") or "")
            for item in answers.values()
            if isinstance(item, dict) and str(item.get("answer_text") or "").strip()
        ]
        combined_answers = "\n".join(answer_texts).encode("utf-8")
        capture_members.append({
            "member_index": index,
            "status": member.get("status"),
            "provider_model": member.get("provider_model"),
            "prompt_version": member.get("prompt_version"),
            "questions": [
                {"question_index": question.get("question_index"), "text": question.get("question_text")}
                for question in member.get("questions") or []
            ],
            "answer_count": len(answer_texts),
            "answer_word_counts": [len(answer.split()) for answer in answer_texts],
            "answers_sha256": hashlib.sha256(combined_answers).hexdigest() if combined_answers else None,
        })

    capture = {
        "capture_kind": "live-ai-api-acceptance",
        "credentials_or_student_names_included": False,
        "submission": {
            "submission_id": submission_id,
            "version": review.get("version"),
            "summary_status": review.get("summary_status"),
            "summary_text": review.get("ai_digest_summary"),
            "summary_provider_model": review.get("summary_provider_model"),
            "summary_prompt_version": review.get("summary_prompt_version"),
            "summary_input_digest_sha256": review.get("summary_input_digest_sha256"),
            "summary_output_sha256": hashlib.sha256(review["ai_digest_summary"].encode("utf-8")).hexdigest(),
        },
        "viva_members": capture_members,
        "ai_rubric": {
            "proposal_id": proposal.get("id"),
            "status": proposal.get("status"),
            "evidence_status": proposal.get("evidence_status"),
            "provider_model": proposal.get("provider_model"),
            "prompt_version": proposal.get("prompt_version"),
            "input_digest_sha256": proposal.get("input_digest_sha256"),
            "overall_summary": proposal.get("overall_summary"),
            "criteria": proposal.get("criteria"),
        },
        "gradebook_oracle": capture_evidence,
        "capture_limit": "Prompt version and input digest are captured; raw prompts are not persisted or reconstructed by this verifier.",
    }
    capture_path = os.environ.get("ADLAS_SHOWCASE_CAPTURE_PATH")
    if capture_path:
        target = Path(capture_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(capture, ensure_ascii=False, indent=2), encoding="utf-8")

    report = {
        "result": "PASS",
        "submission_id": submission_id,
        "summary_status": review["summary_status"],
        "summary_characters": len(review["ai_digest_summary"]),
        "ai_rubric_status": proposal["status"],
        "ai_rubric_criteria": len(proposal["criteria"]),
        "group_viva_members": len(members),
        "recalculation_students": recalc.get("students_calculated"),
        "gradebook_evidence": verified,
        "capture_path": capture_path,
        "ai_provenance": {
            "summary_provider_model": review.get("summary_provider_model"),
            "summary_prompt_version": review.get("summary_prompt_version"),
            "summary_input_digest_sha256": review.get("summary_input_digest_sha256"),
            "rubric_provider_model": proposal.get("provider_model"),
            "rubric_prompt_version": proposal.get("prompt_version"),
            "rubric_input_digest_sha256": proposal.get("input_digest_sha256"),
        },
        "note": "A provisional total is reported as provisional; the oracle verifies this submission's weighted contribution independently.",
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"SHOWCASE VERIFY FAILED: {exc}", file=sys.stderr)
        raise SystemExit(1)
