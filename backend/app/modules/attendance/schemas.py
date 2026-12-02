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

"""Pydantic request contracts for Attendance endpoints."""

from datetime import datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, Field


class SessionCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    starts_at: datetime | None = None
    valid_minutes: int = Field(default=5, ge=1, le=1440)
    rotation_seconds: int = Field(default=30, ge=10, le=300)


class CheckIn(BaseModel):
    session_id: uuid.UUID
    method: str = Field(pattern="^(QR|PIN)$")
    credential: str = Field(min_length=4, max_length=512)


class RecordUpdate(BaseModel):
    expected_version: int = Field(ge=0)
    status: str = Field(pattern="^(PRESENT|LATE|ABSENT_EXCUSED|ABSENT_UNEXCUSED)$")
    reason: str | None = Field(default=None, max_length=500)


class LeaveRequestCreate(BaseModel):
    reason: str = Field(min_length=3, max_length=1000)
    evidence_object_key: str | None = Field(default=None, max_length=500)


class AttendancePolicyUpdate(BaseModel):
    count_excused_as_present: bool = True
    exam_ban_enabled: bool = False
    absence_threshold_percent: Decimal = Field(default=Decimal("20"), ge=0, le=100)
