# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Course announcements feed (instructor-only posts, student/instructor comments, notifications)."""

from datetime import datetime, timezone
from typing import List, Optional
import uuid
from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, select
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import Base
from app.modules.course.enums import ContextualRole
from app.modules.course.models import CourseEnrollment
from app.modules.course.public_api import CoursePublicService
from app.modules.system.models import User, UserNotification


class CourseAnnouncement(Base):
    __tablename__ = "course_announcements"
    __table_args__ = {"schema": "course"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("course.courses.id", ondelete="CASCADE"), nullable=False)
    author_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False)
    attachment_url = Column(String(500), nullable=True)
    attachment_name = Column(String(255), nullable=True)
    is_pinned = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class CourseAnnouncementComment(Base):
    __tablename__ = "course_announcement_comments"
    __table_args__ = {"schema": "course"}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    announcement_id = Column(UUID(as_uuid=True), ForeignKey("course.course_announcements.id", ondelete="CASCADE"), nullable=False)
    author_id = Column(UUID(as_uuid=True), ForeignKey("identity.users.id", ondelete="RESTRICT"), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))


class AnnouncementCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    content: str = Field(..., min_length=1, max_length=20000)
    attachment_url: Optional[str] = Field(None, max_length=500)
    attachment_name: Optional[str] = Field(None, max_length=255)
    is_pinned: bool = False


class AnnouncementUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=200)
    content: Optional[str] = Field(None, min_length=1, max_length=20000)
    attachment_url: Optional[str] = Field(None, max_length=500)
    attachment_name: Optional[str] = Field(None, max_length=255)
    is_pinned: Optional[bool] = None


class CommentCreateRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=5000)


class AnnouncementCommentDTO(BaseModel):
    id: uuid.UUID
    announcement_id: uuid.UUID
    author_id: uuid.UUID
    author_name: str
    author_role: str
    content: str
    created_at: datetime


class AnnouncementDTO(BaseModel):
    id: uuid.UUID
    course_id: uuid.UUID
    author_id: uuid.UUID
    author_name: str
    title: str
    content: str
    attachment_url: Optional[str] = None
    attachment_name: Optional[str] = None
    is_pinned: bool
    created_at: datetime
    updated_at: datetime
    comments: List[AnnouncementCommentDTO] = Field(default_factory=list)


class CourseAnnouncementService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.course_public = CoursePublicService(db)

    @staticmethod
    def _is_admin(user: User) -> bool:
        return str(getattr(user, "system_role", "") or "").upper() in {"ADMIN", "SUPER_ADMIN"}

    async def _assert_member(self, course_id: uuid.UUID, user: User):
        return await self.course_public.assert_course_role(
            course_id=course_id, user_id=user.id,
            allowed_roles=[ContextualRole.INSTRUCTOR, ContextualRole.TA, ContextualRole.STUDENT],
            is_admin=self._is_admin(user),
        )

    async def _assert_instructor(self, course_id: uuid.UUID, user: User):
        return await self.course_public.assert_course_role(
            course_id=course_id, user_id=user.id,
            allowed_roles=[ContextualRole.INSTRUCTOR],
            is_admin=self._is_admin(user),
        )

    async def list_announcements(self, course_id: uuid.UUID, user: User) -> List[AnnouncementDTO]:
        await self._assert_member(course_id, user)
        rows = (await self.db.execute(
            select(CourseAnnouncement, User.full_name)
            .join(User, User.id == CourseAnnouncement.author_id)
            .where(CourseAnnouncement.course_id == course_id)
            .order_by(CourseAnnouncement.is_pinned.desc(), CourseAnnouncement.created_at.desc())
        )).all()
        ann_ids = [ann.id for ann, _ in rows]
        comments_by_ann: dict[uuid.UUID, list[AnnouncementCommentDTO]] = {aid: [] for aid in ann_ids}
        if ann_ids:
            enroll_rows = (await self.db.execute(
                select(CourseEnrollment.user_id, CourseEnrollment.contextual_role)
                .where(CourseEnrollment.course_id == course_id, CourseEnrollment.enrollment_status == "ACTIVE")
            )).all()
            role_map = {uid: role for uid, role in enroll_rows}
            c_rows = (await self.db.execute(
                select(CourseAnnouncementComment, User.full_name)
                .join(User, User.id == CourseAnnouncementComment.author_id)
                .where(CourseAnnouncementComment.announcement_id.in_(ann_ids))
                .order_by(CourseAnnouncementComment.created_at.asc())
            )).all()
            for comment, author_name in c_rows:
                comments_by_ann.setdefault(comment.announcement_id, []).append(
                    AnnouncementCommentDTO(
                        id=comment.id, announcement_id=comment.announcement_id,
                        author_id=comment.author_id, author_name=author_name,
                        author_role=role_map.get(comment.author_id, "INSTRUCTOR"),
                        content=comment.content, created_at=comment.created_at,
                    )
                )
        return [
            AnnouncementDTO(
                id=ann.id, course_id=ann.course_id, author_id=ann.author_id, author_name=author_name,
                title=ann.title, content=ann.content, attachment_url=ann.attachment_url,
                attachment_name=ann.attachment_name, is_pinned=ann.is_pinned,
                created_at=ann.created_at, updated_at=ann.updated_at,
                comments=comments_by_ann.get(ann.id, []),
            )
            for ann, author_name in rows
        ]

    async def create_announcement(self, course_id: uuid.UUID, user: User, payload: AnnouncementCreateRequest) -> AnnouncementDTO:
        await self._assert_instructor(course_id, user)
        now = datetime.now(timezone.utc)
        ann = CourseAnnouncement(
            id=uuid.uuid4(), course_id=course_id, author_id=user.id,
            title=payload.title.strip(), content=payload.content.strip(),
            attachment_url=payload.attachment_url, attachment_name=payload.attachment_name,
            is_pinned=payload.is_pinned, created_at=now, updated_at=now,
        )
        self.db.add(ann)
        students = await self.course_public.list_active_students(course_id)
        for st in students:
            self.db.add(UserNotification(
                recipient_id=st.user_id, course_id=course_id,
                event_type="COURSE_ANNOUNCEMENT",
                title=f"Thông báo mới: {ann.title}",
                body=ann.content[:180],
                target_type="COURSE_ANNOUNCEMENT", target_id=ann.id,
                target_url=f"/courses/{course_id}?tab=announcements",
                dedupe_key=f"course-ann:{ann.id}:{st.user_id}",
            ))
        await self.db.commit()
        await self.db.refresh(ann)
        return AnnouncementDTO(
            id=ann.id, course_id=ann.course_id, author_id=ann.author_id,
            author_name=user.full_name, title=ann.title, content=ann.content,
            attachment_url=ann.attachment_url, attachment_name=ann.attachment_name,
            is_pinned=ann.is_pinned, created_at=ann.created_at, updated_at=ann.updated_at, comments=[],
        )

    async def update_announcement(
        self, course_id: uuid.UUID, ann_id: uuid.UUID, user: User, payload: AnnouncementUpdateRequest
    ) -> AnnouncementDTO:
        await self._assert_instructor(course_id, user)
        ann = await self.db.get(CourseAnnouncement, ann_id)
        if not ann or ann.course_id != course_id:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài thông báo.")
        if payload.title is not None:
            ann.title = payload.title.strip()
        if payload.content is not None:
            ann.content = payload.content.strip()
        if payload.attachment_url is not None:
            ann.attachment_url = payload.attachment_url or None
        if payload.attachment_name is not None:
            ann.attachment_name = payload.attachment_name or None
        if payload.is_pinned is not None:
            ann.is_pinned = payload.is_pinned
        ann.updated_at = datetime.now(timezone.utc)
        await self.db.commit()
        items = await self.list_announcements(course_id, user)
        return next(item for item in items if item.id == ann_id)

    async def delete_announcement(self, course_id: uuid.UUID, ann_id: uuid.UUID, user: User) -> dict:
        await self._assert_instructor(course_id, user)
        ann = await self.db.get(CourseAnnouncement, ann_id)
        if not ann or ann.course_id != course_id:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài thông báo.")
        await self.db.delete(ann)
        await self.db.commit()
        return {"deleted": True, "id": str(ann_id)}

    async def add_comment(
        self, course_id: uuid.UUID, ann_id: uuid.UUID, user: User, payload: CommentCreateRequest
    ) -> AnnouncementCommentDTO:
        role = await self._assert_member(course_id, user)
        ann = await self.db.get(CourseAnnouncement, ann_id)
        if not ann or ann.course_id != course_id:
            raise HTTPException(status_code=404, detail="Không tìm thấy bài thông báo.")
        comment = CourseAnnouncementComment(
            id=uuid.uuid4(), announcement_id=ann_id, author_id=user.id,
            content=payload.content.strip(), created_at=datetime.now(timezone.utc), updated_at=datetime.now(timezone.utc),
        )
        self.db.add(comment)
        await self.db.commit()
        return AnnouncementCommentDTO(
            id=comment.id, announcement_id=ann_id, author_id=user.id,
            author_name=user.full_name, author_role=role.value if hasattr(role, "value") else str(role),
            content=comment.content, created_at=comment.created_at,
        )

    async def delete_comment(self, course_id: uuid.UUID, ann_id: uuid.UUID, comment_id: uuid.UUID, user: User) -> dict:
        role = await self._assert_member(course_id, user)
        comment = await self.db.get(CourseAnnouncementComment, comment_id)
        if not comment or comment.announcement_id != ann_id:
            raise HTTPException(status_code=404, detail="Không tìm thấy bình luận.")
        is_instructor = role == ContextualRole.INSTRUCTOR or self._is_admin(user)
        if comment.author_id != user.id and not is_instructor:
            raise HTTPException(status_code=403, detail="Bạn không có quyền xóa bình luận này.")
        await self.db.delete(comment)
        await self.db.commit()
        return {"deleted": True, "id": str(comment_id)}
