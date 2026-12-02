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

"""Public helper interface exposed by System Context for TV2 learning reminders."""

from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.system.models import UserNotification


def add_private_learning_reminder(
    db: AsyncSession,
    course_id: UUID,
    recipient_id: UUID,
    message: str,
) -> None:
    """Queue a private learning reminder notification for a student."""
    db.add(
        UserNotification(
            course_id=course_id,
            recipient_id=recipient_id,
            event_type="LEARNING_REMINDER",
            title="Nhắc nhở học tập",
            body=message,
            target_url=f"/courses/{course_id}",
            dedupe_key=f"learning-reminder:{uuid4()}",
        )
    )
