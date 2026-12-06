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

"""Helpers to format repo_audit_data for AI prompts and extract multi-aspect proposal fields."""

from typing import Any, Dict, List


def format_repo_audit_evidence(audit: Dict[str, Any]) -> str:
    """Convert repo_audit_data JSON into a compact, citation-ready text block."""
    lines: List[str] = []
    name_chk = audit.get("repo_name_check") or {}
    if name_chk.get("enabled"):
        status = "Dat" if name_chk.get("passed") else "Vi pham"
        lines.append(f"[TEN_REPO] {status} (Ten: {name_chk.get('repo_name')}, Mau: {name_chk.get('pattern')})")
    elif name_chk.get("repo_name"):
        lines.append(f"[TEN_REPO] {name_chk.get('repo_name')}")

    struct = audit.get("required_structure") or {}
    present = ", ".join(struct.get("present") or []) or "Khong co"
    missing = ", ".join(struct.get("missing") or []) or "Khong co"
    if struct.get("present") or struct.get("missing"):
        lines.append(f"[KHUNG_THU_MUC] Du: {present} | Thieu: {missing}")

    naming = audit.get("file_naming") or {}
    if naming.get("convention") and naming.get("convention") != "NONE":
        viols = ", ".join(naming.get("violations") or []) or "Khong co"
        lines.append(
            f"[DAT_TEN_FILE] Chuan {naming.get('convention')} (Kiem tra {naming.get('checked_count', 0)} file) | Vi pham: {viols}"
        )

    junk = audit.get("junk_found") or []
    lines.append(f"[MUC_RAC_NHAY_CAM] {', '.join(junk) if junk else 'Khong phat hien'}")

    cstats = audit.get("commit_stats") or {}
    if cstats.get("total_commits"):
        lines.append(f"[THONG_KE_COMMIT] Tong: {cstats['total_commits']} commits.")
        for au in cstats.get("authors") or []:
            lines.append(f"- {au.get('author')}: {au.get('commit_count')} commits")
    return "\n".join(lines)


def extract_multi_aspect_fields(item: Dict[str, Any], scoreable_ids: set[str]) -> Dict[str, Any]:
    """Safely extract multi-aspect feedback and citations from raw AI criterion JSON."""
    viva_align = str(item.get("viva_alignment") or "NOT_APPLICABLE").upper()
    if viva_align not in {"CONSISTENT", "PARTIAL", "CONFLICTING", "NOT_APPLICABLE"}:
        viva_align = "NOT_APPLICABLE"

    raw_citations = item.get("citations") if isinstance(item.get("citations"), list) else []
    citations: List[Dict[str, str]] = []
    for c in raw_citations[:5]:
        if not isinstance(c, dict):
            continue
        sid = str(c.get("source_id") or "")
        if sid and sid not in scoreable_ids:
            continue
        quote = str(c.get("quote") or "").strip()[:300]
        if quote:
            citations.append({
                "source_id": sid,
                "location": str(c.get("location") or "")[:120],
                "quote": quote,
            })

    return {
        "viva_alignment": viva_align,
        "lo_fulfillment": str(item.get("lo_fulfillment") or "").strip()[:600] or None,
        "structure_and_convention": str(item.get("structure_and_convention") or "").strip()[:600] or None,
        "viva_understanding": str(item.get("viva_understanding") or "").strip()[:600] or None,
        "project_limitations": str(item.get("project_limitations") or "").strip()[:600] or None,
        "improvement_suggestions": str(item.get("improvement_suggestions") or "").strip()[:600] or None,
        "citations": citations,
    }
