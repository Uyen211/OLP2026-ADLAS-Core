# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""TV1 E2E checks against seeded P0+P1 demo dataset."""

from __future__ import annotations

from tests.e2e.conftest import api_call, oid, p1id


def test_tv1_admin_role_and_system_probe(tokens):
    st, body = api_call("GET", "/system/infrastructure/health", token=tokens["admin"])
    assert st == 200 and body is not None
    st_u, _ = api_call("GET", "/system/auth/users", token=tokens["admin"])
    assert st_u == 200
    st_deny, _ = api_call("GET", "/system/auth/users", token=tokens["sv01"])
    assert st_deny in (401, 403)


def test_tv1_courses_and_announcements(tokens, course_ids):
    for cc, cid in course_ids.items():
        st, crs = api_call("GET", f"/courses/{cid}", token=tokens["teacher"])
        assert st == 200, f"{cc} course failed: {st}"
        assert crs["course_code"] == cc

        st_ann, anns = api_call("GET", f"/courses/{cid}/announcements", token=tokens["sv01"])
        assert st_ann == 200, f"{cc} announcements failed: {st_ann}"
        assert isinstance(anns, list) and len(anns) >= 1


def test_tv1_submissions_including_late_and_aux_courses(tokens, course_ids):
    # IT301 BT2 submissions (includes SV019 is_late=True and SV006 VIVA_COMPLETED)
    bt2_id = str(oid("asg:IT301:bt2"))
    st, subs = api_call("GET", f"/assessments/assignments/{bt2_id}/submissions", token=tokens["teacher"])
    assert st == 200
    assert len(subs) >= 6
    late_subs = [s for s in subs if s.get("is_late") is True]
    assert len(late_subs) >= 1, "Expected late submission fixture for SV019"

    # IT201 BT1 & IT401 BT1 submissions
    for slug in ("it201-bt1", "it401-bt1"):
        aid = str(p1id(f"assign:{slug}"))
        st_s, s_list = api_call("GET", f"/assessments/assignments/{aid}/submissions", token=tokens["teacher"])
        assert st_s == 200
        assert len(s_list) >= 2


def test_tv1_speedgrader_and_viva_review(tokens):
    bt2_id = str(oid("asg:IT301:bt2"))
    st_list, subs = api_call("GET", f"/assessments/assignments/{bt2_id}/submissions", token=tokens["teacher"])
    assert st_list == 200 and len(subs) > 0
    target = next((s for s in subs if s.get("status") == "VIVA_COMPLETED"), subs[0])
    st, sg = api_call("GET", f"/gradebook/submissions/{target['id']}/speedgrader", token=tokens["teacher"])
    assert st == 200
    assert sg is not None


def test_tv1_gradebook_and_reporting_exports(tokens, course_ids):
    for cc, cid in course_ids.items():
        st_gb, _ = api_call("GET", f"/gradebook/courses/{cid}", token=tokens["teacher"])
        assert st_gb == 200, f"{cc} gradebook failed: {st_gb}"

    # IT301 is unpublished draft -> export without confirm_draft=true should fail (400/409/422)
    it301_id = course_ids["IT301"]
    st_no_conf, _ = api_call("GET", f"/analytics/reports/courses/{it301_id}/export/csv", token=tokens["teacher"])
    assert st_no_conf in (400, 409, 422)

    # With confirm_draft=true -> CSV, Excel, PDF all return 200 with non-empty bytes
    for fmt in ("csv", "excel", "pdf"):
        st_exp, body = api_call("GET", f"/analytics/reports/courses/{it301_id}/export/{fmt}?confirm_draft=true", token=tokens["teacher"])
        assert st_exp == 200, f"Export {fmt} failed: {st_exp}"
        assert isinstance(body, (bytes, dict, list)) and len(body) > 100
