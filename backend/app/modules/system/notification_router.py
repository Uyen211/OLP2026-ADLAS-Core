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

import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.identity.dependencies import CurrentUser, get_current_user
from app.modules.system.models import UserNotification

router = APIRouter(prefix="/api/v1/notifications", tags=["Notifications"])


class NotificationItem(BaseModel):
    id: uuid.UUID
    event_type: str
    title: str
    body: str
    target_type: Optional[str] = None
    target_id: Optional[uuid.UUID] = None
    target_url: Optional[str] = None
    occurred_at: datetime
    read_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class NotificationFeed(BaseModel):
    items: List[NotificationItem]
    unread_count: int


@router.get("", response_model=NotificationFeed)
async def list_notifications(
    unread_only: bool = False,
    limit: int = Query(30, ge=1, le=100),
    before: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    base = select(UserNotification).where(UserNotification.recipient_id == current_user.user.id)
    if unread_only:
        base = base.where(UserNotification.read_at.is_(None))
    if before:
        base = base.where(UserNotification.occurred_at < before)
    rows = (await db.execute(base.order_by(UserNotification.occurred_at.desc()).limit(limit))).scalars().all()
    unread_count = await db.scalar(select(func.count()).select_from(UserNotification).where(
        UserNotification.recipient_id == current_user.user.id,
        UserNotification.read_at.is_(None),
    ))
    return NotificationFeed(items=list(rows), unread_count=int(unread_count or 0))


@router.patch("/{notification_id}/read", response_model=NotificationItem)
async def mark_notification_read(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    row = await db.scalar(select(UserNotification).where(
        UserNotification.id == notification_id,
        UserNotification.recipient_id == current_user.user.id,
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy thông báo.")
    if row.read_at is None:
        row.read_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(row)
    return row


@router.post("/read-all", status_code=204)
async def mark_all_notifications_read(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
):
    await db.execute(
        UserNotification.__table__.update()
        .where(UserNotification.recipient_id == current_user.user.id, UserNotification.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    await db.commit()
