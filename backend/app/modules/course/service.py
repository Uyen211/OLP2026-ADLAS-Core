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
