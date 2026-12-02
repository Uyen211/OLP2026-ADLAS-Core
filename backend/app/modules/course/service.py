# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Compatibility facade re-exporting split Course service classes."""

from app.modules.course.services.course_core_service import CourseService
from app.modules.course.services.course_helpers import (
    JoinCodeRateLimiter,
    default_join_rate_limiter,
    sanitize_syllabus_html,
)
from app.modules.course.services.group_service import GroupService
from app.modules.course.services.lo_service import LearningObjectiveService
from app.modules.course.services.roster_service import RosterService

__all__ = [
    "CourseService",
    "GroupService",
    "JoinCodeRateLimiter",
    "LearningObjectiveService",
    "RosterService",
    "default_join_rate_limiter",
    "sanitize_syllabus_html",
]
