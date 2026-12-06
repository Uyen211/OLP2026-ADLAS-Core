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

"""TV2 E2E checks against seeded P0+P1 demo dataset."""

from __future__ import annotations

import uuid

from tests.e2e.conftest import api_call, oid, p1id


def test_tv2_materials_and_downloads_all_courses(tokens, course_ids):
    # Check modules across all 3 courses (8 modules each)
    for cc, cid in course_ids.items():
        st, mods = api_call("GET", f"/courses/{cid}/learning/modules", token=tokens["sv01"])
        assert st == 200, f"{cc} modules failed: {st}"
        assert len(mods) == 8, f"{cc} expected 8 modules, got {len(mods)}"

    # Check downloading P0 PDF and WebM video in IT301
    it301_id = course_ids["IT301"]
    for key in ("pdf", "webm"):
        mat_id = str(oid(f"mat:IT301:ch4:{key}"))
        st_dl, data = api_call("GET", f"/courses/{it301_id}/learning/materials/{mat_id}/download", token=tokens["sv01"])
        assert st_dl == 200, f"Download {key} failed: {st_dl}"
        assert isinstance(data, bytes) and len(data) > 1000


def test_tv2_checkpoints_across_three_courses(tokens, course_ids):
    # IT301 WebM has 4 checkpoints
    vid_id = str(oid("mat:IT301:ch4:webm"))
    st3, cps3 = api_call("GET", f"/courses/{course_ids['IT301']}/learning/materials/{vid_id}/checkpoints", token=tokens["sv15"])
    assert st3 == 200 and len(cps3) == 4

    # Document checkpoints cover several distinct sections, not only one prompt.
    slide3_id = str(oid("mat:IT301:ch4:pptx"))
    st, checkpoints = api_call(
        "GET", f"/courses/{course_ids['IT301']}/learning/materials/{slide3_id}/checkpoints",
        token=tokens["sv15"],
    )
    assert st == 200
    assert {8, 9, 10} <= {checkpoint["section_index"] for checkpoint in checkpoints}

    mat2_id = str(p1id("mat:IT201:py-ch4-lists-loops.pptx"))
    st2, cps2 = api_call("GET", f"/courses/{course_ids['IT201']}/learning/materials/{mat2_id}/checkpoints", token=tokens["sv15"])
    assert st2 == 200
    assert {5, 9, 10} <= {checkpoint["section_index"] for checkpoint in cps2}

    mat4_id = str(p1id("mat:IT401:git-ch5-collab.pptx"))
    st4, cps4 = api_call("GET", f"/courses/{course_ids['IT401']}/learning/materials/{mat4_id}/checkpoints", token=tokens["sv01"])
    assert st4 == 200
    assert {5, 6, 7} <= {checkpoint["section_index"] for checkpoint in cps4}


def test_tv2_socratic_and_tutor_rag(tokens, course_ids):
    # IT301 Socratic exercise + IT201 Socratic exercise
    md3_id = str(oid("mat:IT301:ch4:md"))
    st3, ex3 = api_call("GET", f"/courses/{course_ids['IT301']}/learning/materials/{md3_id}/socratic/exercises", token=tokens["sv15"])
    assert st3 == 200 and len(ex3) >= 1

    md2_id = str(p1id("mat:IT201:py-ch5-conditionals.md"))
    st2, ex2 = api_call("GET", f"/courses/{course_ids['IT201']}/learning/materials/{md2_id}/socratic/exercises", token=tokens["sv15"])
    assert st2 == 200 and len(ex2) >= 1

    # Tutor open endpoint
    st_tut, tut_body = api_call("POST", f"/courses/{course_ids['IT301']}/learning/tutor/open", token=tokens["sv15"], payload={"request_id": str(uuid.uuid4())})
    assert st_tut == 200, f"Tutor open failed: {st_tut} {tut_body}"


def test_tv2_heatmap_diagnostics_three_courses(tokens, course_ids):
    for cc, cid in course_ids.items():
        st, hm = api_call("GET", f"/analytics/instructor/courses/{cid}/heatmap", token=tokens["teacher"])
        assert st == 200, f"{cc} heatmap failed: {st} {hm}"
        cells = hm.get("cells", hm) if isinstance(hm, dict) else hm
        assert len(cells) > 0, f"{cc} heatmap has 0 cells"
