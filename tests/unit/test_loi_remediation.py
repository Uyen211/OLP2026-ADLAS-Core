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

"""Targeted unit tests for loi.md remediation requirements."""

from decimal import Decimal
import io

import openpyxl

from app.modules.analytics.reporting.excel_builder import build_excel
from app.modules.examination.passcode_cipher import decrypt_exam_passcode, encrypt_exam_passcode
from app.modules.examination.schemas.regrade import ManualScoreAdjustmentRequest
from tests.unit.test_academic_reporting import _sample_report


def test_exam_passcode_cipher_roundtrip():
    token = encrypt_exam_passcode("AB12CD")
    assert token != "AB12CD"
    assert decrypt_exam_passcode(token) == "AB12CD"
    assert decrypt_exam_passcode(None) is None


def test_manual_score_adjustment_allows_empty_reason():
    req = ManualScoreAdjustmentRequest(new_score=Decimal("8.5"))
    assert req.reason == ""
    assert req.new_score == Decimal("8.5")


def test_reporting_excel_has_no_watermark_when_unlocked():
    raw = build_excel(_sample_report(is_locked=False))
    wb = openpyxl.load_workbook(io.BytesIO(raw))
    for name in wb.sheetnames:
        ws = wb[name]
        values = [str(c.value) for row in ws.iter_rows() for c in row if c.value is not None]
        assert not any("BẢNG ĐIỂM DỰ KIẾN" in v for v in values)
        assert not any("CHƯA KHÓA" in v for v in values)
    wb.close()
