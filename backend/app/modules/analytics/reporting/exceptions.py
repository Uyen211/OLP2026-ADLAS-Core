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

"""Domain exceptions for academic grade report export (T2-P-M6-03)."""

from fastapi import status
from app.core.exceptions import ADLASException


class MissingGradesConfirmationRequiredException(ADLASException):
    """E-EXP-01: some students lack component grades; draft export needs explicit confirmation."""

    def __init__(self, missing_count: int):
        super().__init__(
            code="E-EXP-01",
            detail=(
                f"{missing_count} student(s) do not have all component grades yet. "
                "Confirm draft export (confirm_draft=true) to continue."
            ),
            status_code=status.HTTP_409_CONFLICT,
        )
        self.missing_count = missing_count


class ReportAccessDeniedException(ADLASException):
    """E-REP-01: only the course Instructor or an Admin may export grade reports."""

    def __init__(self):
        super().__init__(
            code="E-REP-01",
            detail="Only the course instructor or an administrator can export grade reports.",
            status_code=status.HTTP_403_FORBIDDEN,
        )


class ReportDataUnavailableException(ADLASException):
    """E-REP-02: the course does not exist or has no gradebook data to export."""

    def __init__(self, detail: str = "No gradebook data is available for this course."):
        super().__init__(
            code="E-REP-02",
            detail=detail,
            status_code=status.HTTP_404_NOT_FOUND,
        )
