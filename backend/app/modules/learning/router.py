# Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# SPDX-License-Identifier: MIT

"""Facade re-exporting Learning router for backward-compatible imports."""

from app.core.database import AsyncSessionLocal
from app.modules.learning.routers import router
from app.modules.learning.routers.material_router import _resolve_media_type
from app.modules.learning.routers.module_router import _is_admin

__all__ = ["AsyncSessionLocal", "_is_admin", "_resolve_media_type", "router"]
