# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""REST API router for Learning Modules, Materials, and File Uploads."""

import asyncio
import json
import mimetypes
import os
from typing import List, Union
import uuid
from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal, get_db
from app.core.exceptions import ADLASException
from app.modules.examination.public_api import ExaminationPublicService
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.learning.schemas import (
    BatchCheckpointCreateRequest,
    BatchCheckpointCreateResponse,
    CheckpointCreate,
    CheckpointInstructorResponse,
    CheckpointStudentResponse,
    CheckpointSubmitRequest,
    CheckpointSubmitResponse,
    CheckpointSuggestionItem,
    CheckpointSuggestionsResponse,
    CheckpointUpdate,
    GenerateCheckpointSuggestionsRequest,
    MaterialCreate,
    MaterialResponse,
    MaterialSectionsResponse,
    MaterialStructuredContentResponse,
    MaterialUpdate,
    MaterialUploadResponse,
    ModuleCreate,
    ModuleReorderRequest,
    ModuleResponse,
    ModuleUpdate,
    PublishToggleRequest,
    SocraticAssignedStart,
    SocraticExerciseInput,
    SocraticExercisePatch,
    SocraticSelectedStart,
    SocraticSessionPatch,
    SocraticTurnInput,
    SuggestPageCheckpointRequest,
)
from app.modules.learning.service import (
    LearningCheckpointService,
    LearningMaterialService,
    LearningModuleService,
)
from app.modules.learning.socratic_service import AWAITING_FOLLOW_UP, SocraticService

router = APIRouter(
    prefix="/api/v1/courses/{course_id}/learning",
    tags=["Learning Materials & Socratic AI"],
)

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


@router.get(_SOCRATIC_PATH + "/sections/{section_index}/selectable-text")
async def get_socratic_selectable_text(
    section_index: int, service: SocraticService = Depends(_socratic_request),
):
    return await service.selectable_text(section_index)


@router.post(_SOCRATIC_PATH + "/sessions")
async def start_socratic_session(
    payload: SocraticAssignedStart | SocraticSelectedStart,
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
    try:
        async with AsyncSessionLocal() as db:
            service = SocraticService(db, *scope)
            await _socratic_stream_guard(db, scope, epoch)
            turn, payload = await service.prepare_feedback(session_id, turn_id)
        yield _socratic_event("accepted", {"turn_id": turn_id, "submitted_at": turn["submitted_at"]})

        if should_evaluate and payload is not None:
            async with AsyncSessionLocal() as db:
                await _socratic_stream_guard(db, scope, epoch)
            result = await SocraticService.evaluate_feedback(payload)
        else:
            result = None
        async with AsyncSessionLocal.begin() as db:
            await ExaminationPublicService(db).lock_tutor_actor(scope[2])
            await _socratic_stream_guard(db, scope, epoch)
            turn, state = await SocraticService(db, *scope).complete_feedback(session_id, turn_id, result)

        # Stream only the stored, approved hint. Keep buffers small so the exam guard
        # can shut down the stream at the next event if a timed exam starts.
        message = turn["response_text"] or ""
        for offset in range(0, len(message), 48):
            async with AsyncSessionLocal() as db:
                await _socratic_stream_guard(db, scope, epoch)
            yield _socratic_event("delta", {"text": message[offset:offset + 48]})
            await asyncio.sleep(0)

        async with AsyncSessionLocal() as db:
            await _socratic_stream_guard(db, scope, epoch)
        yield _socratic_event("done", {
            "feedback_status": turn["feedback_status"], "state": state,
            "can_follow_up": state == AWAITING_FOLLOW_UP,
        })
    except ADLASException as exc:
        yield _socratic_event("error", {"code": exc.detail["code"], "message": exc.detail["message"]})
    except SQLAlchemyError:
        yield _socratic_event("error", {
            "code": "E-SOC-STREAM", "message": "Không thể lấy phản hồi. Hãy mở lại phiên để kiểm tra bài đã nộp.",
        })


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


def _is_admin(current_user: CurrentUser) -> bool:
    """Resolve system admin privileges safely from User.system_role."""
    return (getattr(current_user.user, "system_role", "") or "").upper() == "ADMIN"


_MEDIA_TYPE_MAP = {
    ".pdf": "application/pdf",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".ppt": "application/vnd.ms-powerpoint",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
}


def _resolve_media_type(file_path: str) -> str:
    """Resolve MIME media_type for inline material streaming."""
    ext = os.path.splitext(file_path)[1].lower()
    if ext in _MEDIA_TYPE_MAP:
        return _MEDIA_TYPE_MAP[ext]
    guessed, _ = mimetypes.guess_type(file_path)
    return guessed or "application/octet-stream"


# -----------------------------------------------------------------------------
# Module Routes
# -----------------------------------------------------------------------------
@router.get("/modules", response_model=List[ModuleResponse])
async def list_course_modules(
    course_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List all modules for a course. Instructors see all; students see published and unlocked."""
    service = LearningModuleService(db)
    return await service.list_modules(
        course_id=course_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/modules", response_model=ModuleResponse, status_code=status.HTTP_201_CREATED)
async def create_course_module(
    course_id: uuid.UUID,
    payload: ModuleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Create a new chapter/module in course (Instructor only)."""
    service = LearningModuleService(db)
    return await service.create_module(
        course_id=course_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.put("/modules/reorder", response_model=List[ModuleResponse])
async def reorder_course_modules(
    course_id: uuid.UUID,
    payload: ModuleReorderRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Batch reorder module sequence index (Instructor only)."""
    service = LearningModuleService(db)
    return await service.reorder_modules(
        course_id=course_id,
        ordered_ids=payload.module_ids,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/modules/{module_id}", response_model=ModuleResponse)
async def get_module_detail(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get single module detail (enforces lock guards for students)."""
    service = LearningModuleService(db)
    return await service.get_module_detail(
        course_id=course_id,
        module_id=module_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.put("/modules/{module_id}", response_model=ModuleResponse)
async def update_module_metadata(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    payload: ModuleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Update module title, unlock date, or prerequisite (Instructor only)."""
    service = LearningModuleService(db)
    return await service.update_module(
        course_id=course_id,
        module_id=module_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.delete("/modules/{module_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_course_module(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Delete module and cascade remove all materials (Instructor only)."""
    service = LearningModuleService(db)
    await service.delete_module(
        course_id=course_id,
        module_id=module_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.patch("/modules/{module_id}/publish", response_model=ModuleResponse)
async def toggle_module_publish_status(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    payload: PublishToggleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Toggle module published visibility (Instructor only)."""
    service = LearningModuleService(db)
    return await service.toggle_publish(
        course_id=course_id,
        module_id=module_id,
        is_published=payload.is_published,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


# -----------------------------------------------------------------------------
# Learning Material Routes
# -----------------------------------------------------------------------------
@router.post("/modules/{module_id}/materials", response_model=MaterialResponse, status_code=status.HTTP_201_CREATED)
async def create_learning_material(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    payload: MaterialCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Add a learning material to a module (Instructor only)."""
    service = LearningMaterialService(db)
    return await service.create_material(
        course_id=course_id,
        module_id=module_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/modules/{module_id}/materials/upload", response_model=MaterialUploadResponse)
async def upload_material_file(
    course_id: uuid.UUID,
    module_id: uuid.UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Upload material file with BR-STORAGE-02 quota checking (Instructor only)."""
    service = LearningMaterialService(db)
    return await service.upload_material_file(
        course_id=course_id,
        module_id=module_id,
        file=file,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}", response_model=MaterialResponse)
async def get_material_detail(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get single learning material detail."""
    service = LearningMaterialService(db)
    return await service.get_material_detail(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}/download")
async def download_material_file(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Download physical file for a learning material (enforces lock guards for students)."""
    service = LearningMaterialService(db)
    file_path = await service.get_material_file_path(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    return FileResponse(
        path=file_path,
        filename=os.path.basename(file_path),
    )


@router.get("/materials/{material_id}/preview")
async def preview_material_file(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Stream physical file inline for browser preview (enforces lock guards for students)."""
    service = LearningMaterialService(db)
    file_path = await service.get_material_file_path(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    filename = os.path.basename(file_path)
    media_type = _resolve_media_type(file_path)
    return FileResponse(
        path=file_path,
        media_type=media_type,
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.get(
    "/materials/{material_id}/structured-content",
    response_model=MaterialStructuredContentResponse,
)
async def get_material_structured_content(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Extract paginated/sectioned structure for PDF, PowerPoint, and Document materials."""
    service = LearningMaterialService(db)
    return await service.get_material_structured_content(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.get("/materials/{material_id}/pages/{page_index}/image")
async def get_pdf_page_image(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    page_index: int,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Serve rendered PNG image for a single PDF page (enforces access guards)."""
    service = LearningMaterialService(db)
    img_path = await service.get_pdf_page_image_path(
        course_id=course_id,
        material_id=material_id,
        page_index=page_index,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    return FileResponse(path=img_path, media_type="image/png")


@router.put("/materials/{material_id}", response_model=MaterialResponse)
async def update_material_metadata(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: MaterialUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Update learning material metadata (Instructor only)."""
    service = LearningMaterialService(db)
    return await service.update_material(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.delete("/materials/{material_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_learning_material(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Delete learning material (Instructor only)."""
    service = LearningMaterialService(db)
    await service.delete_material(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.patch("/materials/{material_id}/publish", response_model=MaterialResponse)
async def toggle_material_publish_status(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: PublishToggleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Toggle material published visibility (Instructor only)."""
    service = LearningMaterialService(db)
    return await service.toggle_publish(
        course_id=course_id,
        material_id=material_id,
        is_published=payload.is_published,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/materials/{material_id}/complete")
async def complete_learning_material(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Record material completion for student to satisfy module prerequisites."""
    service = LearningMaterialService(db)
    await service.complete_material(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
    return {"status": "completed", "material_id": str(material_id)}


# -----------------------------------------------------------------------------
# Interactive Checkpoint Routes (Task T2-P-M2-03)
# -----------------------------------------------------------------------------
@router.get(
    "/materials/{material_id}/checkpoints",
    response_model=Union[List[CheckpointInstructorResponse], List[CheckpointStudentResponse]],
)
async def list_material_checkpoints(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List checkpoints for a material. Students receive pass status without correct_option."""
    service = LearningCheckpointService(db)
    return await service.list_checkpoints(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/checkpoints",
    response_model=CheckpointInstructorResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_material_checkpoint(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: CheckpointCreate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Create a new interactive checkpoint on a video or document (Instructor only)."""
    service = LearningCheckpointService(db)
    return await service.create_checkpoint(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.put("/checkpoints/{checkpoint_id}", response_model=CheckpointInstructorResponse)
async def update_material_checkpoint(
    course_id: uuid.UUID,
    checkpoint_id: uuid.UUID,
    payload: CheckpointUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Update an existing checkpoint (Instructor only)."""
    service = LearningCheckpointService(db)
    return await service.update_checkpoint(
        course_id=course_id,
        checkpoint_id=checkpoint_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.delete("/checkpoints/{checkpoint_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_material_checkpoint(
    course_id: uuid.UUID,
    checkpoint_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Delete an interactive checkpoint (Instructor only)."""
    service = LearningCheckpointService(db)
    await service.delete_checkpoint(
        course_id=course_id,
        checkpoint_id=checkpoint_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post("/checkpoints/{checkpoint_id}/submit", response_model=CheckpointSubmitResponse)
async def submit_checkpoint_answer(
    course_id: uuid.UUID,
    checkpoint_id: uuid.UUID,
    payload: CheckpointSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Submit student answer to a checkpoint and record pass status."""
    service = LearningCheckpointService(db)
    return await service.submit_checkpoint(
        course_id=course_id,
        checkpoint_id=checkpoint_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


# -----------------------------------------------------------------------------
# AI Section Extraction & Grounded Checkpoint Routes (Task T2-I-M2-04)
# -----------------------------------------------------------------------------
@router.get(
    "/materials/{material_id}/sections",
    response_model=MaterialSectionsResponse,
)
async def get_material_sections(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Extract or return cached hierarchical sections for a PDF/PPTX material."""
    service = LearningCheckpointService(db)
    return await service.get_material_sections(
        course_id=course_id,
        material_id=material_id,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/generate-checkpoint-suggestions",
    response_model=CheckpointSuggestionsResponse,
)
async def generate_checkpoint_suggestions(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: GenerateCheckpointSuggestionsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Generate grounded MCQ checkpoint suggestions from selected sections."""
    await ExaminationPublicService(db).assert_socratic_allowed(current_user.user.id)
    service = LearningCheckpointService(db)
    return await service.generate_checkpoint_suggestions(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/pages/{page_index}/suggest-checkpoint",
    response_model=CheckpointSuggestionItem,
)
async def suggest_page_checkpoint(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    page_index: int,
    payload: SuggestPageCheckpointRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Generate 1 grounded MCQ suggestion for the exact page/slide currently viewed in Studio."""
    await ExaminationPublicService(db).assert_socratic_allowed(current_user.user.id)
    service = LearningCheckpointService(db)
    return await service.suggest_page_checkpoint(
        course_id=course_id,
        material_id=material_id,
        page_index=page_index,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )


@router.post(
    "/materials/{material_id}/batch-checkpoints",
    response_model=BatchCheckpointCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def batch_create_checkpoints(
    course_id: uuid.UUID,
    material_id: uuid.UUID,
    payload: BatchCheckpointCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Save multiple instructor-approved AI checkpoints in 1 click."""
    service = LearningCheckpointService(db)
    return await service.batch_create_checkpoints(
        course_id=course_id,
        material_id=material_id,
        payload=payload,
        user_id=current_user.user.id,
        is_admin=_is_admin(current_user),
    )
