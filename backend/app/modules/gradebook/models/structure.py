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

"""SQLAlchemy mappings for the canonical gradebook structure."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, CheckConstraint, Column, ForeignKey, Integer, Numeric, SmallInteger, String
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
import app.modules.course.models  # noqa: F401
import app.modules.system.models  # noqa: F401


class GradebookGroup(Base):
    __tablename__ = "gradebook_groups"
    __table_args__ = (
        CheckConstraint("weight_percent BETWEEN 0 AND 100", name="chk_gradebook_group_weight"),
        CheckConstraint("category_scope IN ('assignments', 'attendance', 'final', 'midterm')", name="chk_gradebook_group_scope"),
        CheckConstraint("distribution_mode IN ('EQUAL', 'CUSTOM', 'MULTIPLIER')", name="chk_gradebook_distribution_mode"),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    group_name = Column(String(100), nullable=False)
    category_scope = Column(String(20), nullable=False, default="assignments")
    category_key = Column(String(20), nullable=False, default="assignments")
    weight_percent = Column(Numeric(5, 2), nullable=False)
    distribution_mode = Column(String(20), nullable=False, default="EQUAL")
    drop_lowest_count = Column(Integer, nullable=False, default=0)
    is_hurdle = Column(Boolean, nullable=False, default=False)
    hurdle_min_score = Column(Numeric(4, 2), nullable=True, default=4)
    is_active = Column(Boolean, nullable=False, default=True)
    version = Column(Integer, nullable=False, default=1)


class CourseGradebookCategory(Base):
    __tablename__ = "course_gradebook_categories"
    __table_args__ = (
        CheckConstraint("category_key IN ('assignments', 'attendance', 'final', 'midterm')", name="chk_course_grade_category_key"),
        CheckConstraint("weight_percent BETWEEN 0 AND 100", name="chk_course_grade_category_weight"),
        CheckConstraint("display_order BETWEEN 1 AND 4", name="chk_course_grade_category_order"),
        {"schema": "gradebook"},
    )

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    category_key = Column(String(20), primary_key=True)
    display_order = Column(SmallInteger, nullable=False)
    weight_percent = Column(Numeric(5, 2), nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    version = Column(Integer, nullable=False, default=1)


class GradebookColumn(Base):
    __tablename__ = "gradebook_columns"
    __table_args__ = (
        CheckConstraint("max_points > 0", name="chk_gradebook_column_max_points"),
        CheckConstraint(
            "(weight_within_group IS NULL OR weight_within_group > 0) AND (multiplier IS NULL OR multiplier > 0) "
            "AND NOT (weight_within_group IS NOT NULL AND multiplier IS NOT NULL)",
            name="chk_gradebook_column_weights",
        ),
        {"schema": "gradebook"},
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    group_id = Column(UUID(as_uuid=True), ForeignKey("gradebook.gradebook_groups.id", ondelete="RESTRICT"), nullable=False)
    item_type = Column(String(30), nullable=False)
    item_id = Column(UUID(as_uuid=True), nullable=True)
    title = Column(String(150), nullable=False)
    max_points = Column(Numeric(6, 2), nullable=False, default=10)
    weight_within_group = Column(Numeric(5, 2), nullable=True)
    multiplier = Column(Numeric(6, 2), nullable=True)
    is_muted = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    version = Column(Integer, nullable=False, default=1)


class CourseGradebookVersion(Base):
    """Monotonic structure version used to reject stale gradebook edits."""

    __tablename__ = "course_gradebook_versions"
    __table_args__ = {"schema": "gradebook"}

    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), primary_key=True)
    structure_version = Column(Integer, nullable=False, default=1)
