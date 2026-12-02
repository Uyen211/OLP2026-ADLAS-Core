# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Gradebook audit history schemas."""

from datetime import datetime
from decimal import Decimal
from typing import Optional
import uuid
from pydantic import BaseModel


class GradeHistoryItem(BaseModel):
    id: uuid.UUID
    action_type: str
    old_score: Optional[Decimal] = None
    new_score: Optional[Decimal] = None
    reason: Optional[str] = None
    actor_id: Optional[uuid.UUID] = None
    created_at: datetime
