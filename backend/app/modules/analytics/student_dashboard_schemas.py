# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Pydantic schemas for Student Dashboard API."""

from datetime import datetime
from uuid import UUID
from pydantic import BaseModel
from app.modules.analytics.student_dashboard_phase2 import GradeSummaryItem, RadarSummary


class Count(BaseModel):
    completed: int = 0
    total: int = 0


class Week(Count):
    id: UUID
    title: str


class Progress(BaseModel):
    materials: Count | None
    assignments: Count | None
    quizzes: Count | None
    weeks: list[Week] | None
    percent: int | None


class Task(BaseModel):
    id: UUID
    title: str
    kind: str
    state: str
    path: str | None = None
    opens_at: datetime | None = None
    due_at: datetime | None = None


class Dashboard(BaseModel):
    server_time: datetime
    progress: Progress
    todo: list[Task]
    unavailable_sources: list[str]
    grades: list[GradeSummaryItem] = []
    radar: RadarSummary | None = None
