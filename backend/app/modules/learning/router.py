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

"""Facade re-exporting Learning router for backward-compatible imports."""

from app.core.database import AsyncSessionLocal
from app.modules.learning.routers import router
from app.modules.learning.routers.material_router import _resolve_media_type
from app.modules.learning.routers.module_router import _is_admin

__all__ = ["AsyncSessionLocal", "_is_admin", "_resolve_media_type", "router"]
