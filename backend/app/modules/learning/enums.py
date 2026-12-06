# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core
#
# SPDX-License-Identifier: MIT
# @version   1.0.1
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/TLU_TNU
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Enumerations for Learning Materials and Socratic AI bounded context."""

from enum import Enum


class MaterialType(str, Enum):
    """Supported digital learning material format types."""

    SLIDE = "SLIDE"
    PDF = "PDF"
    VIDEO = "VIDEO"
    DOCUMENT = "DOCUMENT"
