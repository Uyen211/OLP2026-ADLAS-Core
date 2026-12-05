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

"""TV3 E2E checks against seeded P0+P1 demo dataset."""

from __future__ import annotations

from tests.e2e.conftest import api_call, p1id


def test_tv3_quizzes_proctoring_and_monitor(tokens, course_ids):
    for cc, cid in course_ids.items():
        st, quizzes = api_call("GET", f"/examinations/courses/{cid}/quizzes", token=tokens["teacher"])
        assert st == 200, f"{cc} quizzes failed: {st}"
        assert len(quizzes) >= 1

    # IT301 Final Quiz monitor + attempts should show flagged SV024 attempt
    fquiz_id = str(p1id("quiz:it301-final"))
    st_mon, _ = api_call("GET", f"/examinations/quizzes/{fquiz_id}/monitor", token=tokens["teacher"])
    assert st_mon == 200, f"Quiz monitor failed: {st_mon}"
    st_att, att_body = api_call("GET", f"/examinations/quizzes/{fquiz_id}/attempts", token=tokens["teacher"])
    assert st_att == 200, f"Quiz attempts failed: {st_att}"
    attempts = att_body.get("attempts", att_body) if isinstance(att_body, dict) else att_body
    flagged = [a for a in attempts if a.get("is_flagged") is True]
    assert len(flagged) >= 1, "Expected flagged attempt (SV024) in IT301 Final Quiz"


def test_tv3_attendance_and_leave_requests(tokens, course_ids):
    for cc, cid in course_ids.items():
        st_lr, lrs = api_call("GET", f"/attendance/courses/{cid}/leave-requests", token=tokens["teacher"])
        assert st_lr == 200, f"{cc} leave-requests failed: {st_lr}"
        if cc in ("IT301", "IT401"):
            assert len(lrs) >= 1

    st_csv, csv_bytes = api_call("GET", f"/attendance/courses/{course_ids['IT301']}/export.csv", token=tokens["teacher"])
    assert st_csv == 200 and len(csv_bytes) > 50


def test_tv3_it401_groups_join_request_peer_review_and_viva(tokens):
    team_aid = str(p1id("assign:it401-team"))
    st_g, grps = api_call("GET", f"/assessments/assignments/{team_aid}/groups", token=tokens["teacher"])
    assert st_g == 200 and len(grps) == 3

    # Group 1 has a PENDING join request from SV010
    g1_id = str(p1id("grp:it401:1"))
    st_jr, jrs = api_call("GET", f"/assessments/groups/{g1_id}/join-requests", token=tokens["sv01"])
    assert st_jr == 200
    assert any(r.get("status") == "PENDING" for r in jrs)

    # Group 2 has an OPEN leader nomination
    g2_id = str(p1id("grp:it401:2"))
    st_ln, lns = api_call("GET", f"/assessments/groups/{g2_id}/leader-election", token=tokens["sv06"])
    assert st_ln == 200
    assert lns is not None

    # Peer reviews factors on IT401 team project Group 3 (Persona G)
    g3_id = str(p1id("grp:it401:3"))
    st_pr, prs = api_call("GET", f"/assessments/assignments/{team_aid}/groups/{g3_id}/peer-reviews/factors", token=tokens["teacher"])
    assert st_pr == 200 and prs is not None


def test_tv3_notifications_for_persona_f_and_g(tokens):
    st_f, nf = api_call("GET", "/notifications", token=tokens["sv25"])
    assert st_f == 200
    items_f = nf.get("items", nf) if isinstance(nf, dict) else nf
    assert len(items_f) >= 1

    st_g, ng = api_call("GET", "/notifications", token=tokens["sv28"])
    assert st_g == 200
    items_g = ng.get("items", ng) if isinstance(ng, dict) else ng
    assert len(items_g) >= 1
