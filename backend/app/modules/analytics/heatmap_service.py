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

"""RBAC-enforced query service for Instructor Heatmap and Private At-Risk list."""

from statistics import mean
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.analytics.heatmap_calc import (
    EXAM_WEIGHT,
    LEARNING_WEIGHT,
    LOW_COVERAGE_THRESHOLD,
    PRIOR_RATE,
    PRIOR_STRENGTH,
    DiagnosticAggregationService,
    build_teaching_advice,
    classify_cell_status,
    compute_struggle_rates,
)
from app.modules.analytics.heatmap_schemas import (
    AtRiskListResponse,
    AtRiskStudentDTO,
    CellDetailDTO,
    CellStatus,
    HeatmapCellDTO,
    HeatmapMatrixResponse,
    MissedQuestionDTO,
    SourceFilter,
    TeachingPlanDTO,
)
from app.modules.course.enums import ContextualRole
from app.modules.course.public_api import CoursePublicService
from app.modules.examination.public_api import read_heatmap_exam_signals
from app.modules.gradebook.public_api import GradebookPublicService
from app.modules.learning.public_api import (
    read_course_student_progress_summary,
    read_heatmap_learning_signals,
)
from app.modules.system.public_api import add_private_learning_reminder

__all__ = [
    "DiagnosticAggregationService",
    "EXAM_WEIGHT",
    "HeatmapQueryService",
    "LEARNING_WEIGHT",
    "LOW_COVERAGE_THRESHOLD",
    "PRIOR_RATE",
    "PRIOR_STRENGTH",
    "build_teaching_advice",
    "classify_cell_status",
    "compute_struggle_rates",
    "read_heatmap_exam_signals",
    "read_heatmap_learning_signals",
]


class HeatmapQueryService:
    """RBAC-enforced query service for Instructor Heatmap and Private At-Risk list."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.aggregator = DiagnosticAggregationService(db)

    async def _assert_instructor(self, course_id: UUID, user_id: UUID) -> None:
        await CoursePublicService(self.db).assert_course_role(
            course_id, user_id, [ContextualRole.INSTRUCTOR],
        )

    async def get_heatmap(
        self,
        course_id: UUID,
        user_id: UUID,
        source_filter: SourceFilter = SourceFilter.ALL,
        persist: bool = False,
    ) -> HeatmapMatrixResponse:
        await self._assert_instructor(course_id, user_id)
        data = await self.aggregator.compute_and_persist(
            course_id=course_id, source_filter=source_filter, persist=persist,
        )
        plans = []
        for week in data["weeks"]:
            questions = [
                (q, cell["lo_code"])
                for cell in data["cells"] if cell["week_number"] == week
                for q in cell["top_misconceptions"]
            ]
            questions.sort(key=lambda item: item[0]["wrong_rate"], reverse=True)
            if questions:
                question, lo_code = questions[0]
                plans.append(
                    TeachingPlanDTO(
                        week_number=week,
                        top_questions=[MissedQuestionDTO(**q) for q, _ in questions[:3]],
                        teaching_advice=build_teaching_advice(lo_code, CellStatus.CAUTION, [question]),
                    )
                )
        return HeatmapMatrixResponse(
            teaching_plans=plans,
            course_id=course_id,
            source_filter=source_filter,
            weeks=data["weeks"],
            los=data["los"],
            cells=[
                HeatmapCellDTO(
                    week_number=c["week_number"],
                    lo_id=c["lo_id"],
                    lo_code=c["lo_code"],
                    status=c["status"],
                    adjusted_rate=c["adjusted_rate"],
                    raw_rate=c["raw_rate"],
                    sample_size=c["sample_size"],
                    total_students=c["total_students"],
                    coverage_rate=c["coverage_rate"],
                    is_low_coverage=c["is_low_coverage"],
                    avg_attempts_to_pass=c["avg_attempts_to_pass"],
                )
                for c in data["cells"]
            ],
            unmapped_lo_count=data["unmapped_lo_count"],
            updated_at=data["updated_at"],
            unavailable_sources=data["unavailable_sources"],
        )

    async def get_cell_detail(
        self,
        course_id: UUID,
        week_number: int,
        lo_id: UUID,
        user_id: UUID,
        source_filter: SourceFilter = SourceFilter.ALL,
    ) -> CellDetailDTO:
        await self._assert_instructor(course_id, user_id)
        data = await self.aggregator.compute_and_persist(
            course_id=course_id, source_filter=source_filter, persist=False,
        )
        for c in data["cells"]:
            if c["week_number"] == week_number and c["lo_id"] == lo_id:
                return CellDetailDTO(
                    week_number=c["week_number"],
                    lo_id=c["lo_id"],
                    lo_code=c["lo_code"],
                    status=c["status"],
                    adjusted_rate=c["adjusted_rate"],
                    raw_rate=c["raw_rate"],
                    sample_size=c["sample_size"],
                    total_students=c["total_students"],
                    coverage_rate=c["coverage_rate"],
                    is_low_coverage=c["is_low_coverage"],
                    avg_attempts_to_pass=c["avg_attempts_to_pass"],
                    top_misconceptions=[MissedQuestionDTO(**q) for q in c["top_misconceptions"]],
                    teaching_advice=c["teaching_advice"],
                    learning_objective=data["lo_map"][lo_id].description,
                    difficult_concepts=c["difficult_concepts"],
                    source_breakdown=c["source_breakdown"],
                )
        raise HTTPException(status_code=404, detail="Không tìm thấy ô chẩn đoán cho Tuần và LO này.")

    async def get_at_risk_students(self, course_id: UUID, user_id: UUID) -> AtRiskListResponse:
        await self._assert_instructor(course_id, user_id)
        data = await self.aggregator.compute_and_persist(
            course_id=course_id, source_filter=SourceFilter.ALL, persist=False,
        )
        students = data["students"]
        progress_map = await self.aggregator._safe_read(read_course_student_progress_summary, course_id)

        weak_los_by_student: dict[UUID, set[str]] = {}
        for c in data["cells"]:
            if c["status"] in (CellStatus.BLIND_SPOT, CellStatus.CAUTION):
                for sid in c.get("struggling_student_ids", set()):
                    weak_los_by_student.setdefault(sid, set()).add(c["lo_code"])

        scores = data["average_scores"]
        class_scores = [scores[s.user_id] for s in students if s.user_id in scores]
        class_average = mean(class_scores) if class_scores else None
        gradebook = GradebookPublicService(self.db)
        at_risk: list[AtRiskStudentDTO] = []
        for s in students:
            progress = float(progress_map.get(s.user_id, 0.0)) if progress_map is not None else None
            weak_los = sorted(weak_los_by_student.get(s.user_id, set()))
            reasons: list[str] = []
            if progress is not None and progress < 30.0:
                reasons.append(f"Tiến độ học liệu thấp ({progress:.0f}%)")
            score = scores.get(s.user_id)
            if score is not None and class_average is not None and score < class_average:
                reasons.append("Điểm kiểm tra dưới trung bình lớp")
            if reasons:
                grades = await gradebook.read_student_published_grades(course_id, s.user_id)
                attendance = next((g["score"] for g in grades if g["item_type"] == "ATTENDANCE"), None)
                last_assignment = max(
                    (
                        g for g in grades
                        if g["item_type"] == "ASSIGNMENT" and g["score"] is not None and g["graded_at"] is not None
                    ),
                    key=lambda g: g["graded_at"],
                    default=None,
                )
                at_risk.append(
                    AtRiskStudentDTO(
                        student_id=s.user_id,
                        student_code=s.user_code,
                        full_name=s.full_name,
                        progress_percent=progress,
                        current_average_score=score,
                        attendance_score=attendance,
                        latest_assignment_score=last_assignment["score"] if last_assignment else None,
                        weak_lo_codes=weak_los,
                        risk_reasons=reasons,
                    )
                )

        return AtRiskListResponse(
            course_id=course_id,
            total_students=len(students),
            at_risk_count=len(at_risk),
            students=at_risk,
            updated_at=data["updated_at"],
        )

    async def send_reminder(self, course_id: UUID, student_id: UUID, sender_id: UUID, message: str) -> None:
        risk = await self.get_at_risk_students(course_id, sender_id)
        if not any(student.student_id == student_id for student in risk.students):
            raise HTTPException(status_code=404, detail="Không tìm thấy sinh viên trong danh sách cảnh báo.")
        message = message.strip()
        if not message:
            raise HTTPException(status_code=422, detail="Nội dung nhắc nhở không được để trống.")
        add_private_learning_reminder(self.db, course_id, student_id, message)
        await self.db.commit()
