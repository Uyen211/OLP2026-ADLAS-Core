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

"""FastAPI router for Socratic reasoning exercises and streaming sessions."""

import asyncio
import json
import uuid
from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import StreamingResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal, get_db
from app.core.exceptions import ADLASException
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.schemas import (
    SocraticAssignedStart,
    SocraticExerciseInput,
    SocraticExercisePatch,
    SocraticSessionPatch,
    SocraticTurnInput,
)
from app.modules.learning.socratic_service import AWAITING_FOLLOW_UP, SocraticService

router = APIRouter()
_SOCRATIC_PATH = "/materials/{material_id}/socratic"


def _socratic_request(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
) -> SocraticService:
    response.headers["Cache-Control"] = "no-store"
    return SocraticService(db, course_id, material_id, current_user.id)


@router.get(_SOCRATIC_PATH + "/exercises")
async def list_socratic_exercises(service: SocraticService = Depends(_socratic_request)):
    return await service.list_exercises()


@router.post(_SOCRATIC_PATH + "/exercises", status_code=status.HTTP_201_CREATED)
async def create_socratic_exercise(
    payload: SocraticExerciseInput, service: SocraticService = Depends(_socratic_request),
):
    return await service.save_exercise(payload)


@router.patch(_SOCRATIC_PATH + "/exercises/{exercise_id}")
async def update_socratic_exercise(
    exercise_id: uuid.UUID, payload: SocraticExercisePatch, service: SocraticService = Depends(_socratic_request),
):
    return await service.save_exercise(payload, exercise_id)


@router.post(_SOCRATIC_PATH + "/exercises/{exercise_id}/archive")
async def archive_socratic_exercise(
    exercise_id: uuid.UUID, service: SocraticService = Depends(_socratic_request),
):
    return await service.archive_exercise(exercise_id)


@router.get(_SOCRATIC_PATH + "/exercises/{exercise_id}/submissions")
async def get_socratic_submissions(
    exercise_id: uuid.UUID,
    limit: int = Query(20, ge=1, le=50),
    cursor: str | None = Query(None, max_length=128),
    service: SocraticService = Depends(_socratic_request),
):
    return await service.submissions(exercise_id, limit, cursor)


@router.post(_SOCRATIC_PATH + "/sessions")
async def start_socratic_session(
    payload: SocraticAssignedStart,
    service: SocraticService = Depends(_socratic_request),
):
    return await service.start(payload)


@router.get(_SOCRATIC_PATH + "/sessions/{session_id}")
async def get_socratic_session(session_id: uuid.UUID, service: SocraticService = Depends(_socratic_request)):
    return await service.get_session(session_id)


@router.patch(_SOCRATIC_PATH + "/sessions/{session_id}")
async def update_socratic_session(
    session_id: uuid.UUID, payload: SocraticSessionPatch, service: SocraticService = Depends(_socratic_request),
):
    return await service.change_session(session_id, payload)


@router.post(_SOCRATIC_PATH + "/sessions/{session_id}/recover")
async def recover_socratic_session(session_id: uuid.UUID, service: SocraticService = Depends(_socratic_request)):
    return await service.recover(session_id)


def _socratic_event(name: str, data: dict) -> str:
    return f"event: {name}\ndata: {json.dumps(jsonable_encoder(data), ensure_ascii=False)}\n\n"


async def _socratic_stream_guard(db, scope, epoch):
    await SocraticService(db, *scope).assert_exam_allowed()
    if await ExaminationPublicService(db).tutor_epoch(scope[2]) != epoch:
        from app.modules.examination.exceptions import ExamAiLockedException

        raise ExamAiLockedException()


async def _stream_socratic_events(scope, session_id, turn_id, should_evaluate, epoch):
    from app.modules.learning import router as _facade

    try:
        async with _facade.AsyncSessionLocal() as db:
            service = SocraticService(db, *scope)
            await _socratic_stream_guard(db, scope, epoch)
            turn, payload = await service.prepare_feedback(session_id, turn_id)
        yield _socratic_event("accepted", {"turn_id": turn_id, "submitted_at": turn["submitted_at"]})

        if should_evaluate and payload is not None:
            async with _facade.AsyncSessionLocal() as db:
                await _socratic_stream_guard(db, scope, epoch)
            result = await SocraticService.evaluate_feedback(payload)
        else:
            result = None
        async with _facade.AsyncSessionLocal.begin() as db:
            await ExaminationPublicService(db).lock_tutor_actor(scope[2])
            await _socratic_stream_guard(db, scope, epoch)
            turn, state = await SocraticService(db, *scope).complete_feedback(session_id, turn_id, result)

        message = turn["response_text"] or ""
        for offset in range(0, len(message), 48):
            async with _facade.AsyncSessionLocal() as db:
                await _socratic_stream_guard(db, scope, epoch)
            yield _socratic_event("delta", {"text": message[offset : offset + 48]})
            await asyncio.sleep(0)

        async with _facade.AsyncSessionLocal() as db:
            await _socratic_stream_guard(db, scope, epoch)
        yield _socratic_event(
            "done",
            {
                "feedback_status": turn["feedback_status"],
                "state": state,
                "can_follow_up": state == AWAITING_FOLLOW_UP,
            },
        )
    except ADLASException as exc:
        yield _socratic_event("error", {"code": exc.detail["code"], "message": exc.detail["message"]})
    except SQLAlchemyError:
        yield _socratic_event(
            "error",
            {"code": "E-SOC-STREAM", "message": "Không thể lấy phản hồi. Hãy mở lại phiên để kiểm tra bài đã nộp."},
        )


@router.post(_SOCRATIC_PATH + "/sessions/{session_id}/stream")
async def stream_socratic_turn(
    session_id: uuid.UUID, payload: SocraticTurnInput, service: SocraticService = Depends(_socratic_request),
):
    turn_id, should_evaluate = await service.accept_turn(session_id, payload)
    epoch = await ExaminationPublicService(service.db).tutor_epoch(service.user_id)
    await service.db.commit()
    scope = service.course_id, service.material_id, service.user_id
    return StreamingResponse(
        _stream_socratic_events(scope, session_id, turn_id, should_evaluate, epoch),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
