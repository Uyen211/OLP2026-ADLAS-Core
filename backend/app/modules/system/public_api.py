# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

from uuid import UUID, uuid4

from app.modules.system.models import UserNotification
from sqlalchemy.ext.asyncio import AsyncSession


def add_private_learning_reminder(
    db: AsyncSession, course_id: UUID, recipient_id: UUID, message: str,
) -> None:
    db.add(UserNotification(
        course_id=course_id,
        recipient_id=recipient_id,
        event_type="LEARNING_REMINDER",
        title="Nhắc nhở học tập",
        body=message,
        target_url=f"/courses/{course_id}",
        dedupe_key=f"learning-reminder:{uuid4()}",
    ))
