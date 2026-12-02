#!/bin/sh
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

set -e

if [ -f "/app/infra/database/migrations/runner.py" ] && [ -n "$DATABASE_URL" ]; then
  python /app/infra/database/migrations/runner.py --database-url "$DATABASE_URL" auto-upgrade
fi

exec uvicorn app.main:app --host 0.0.0.0 --port 8080
