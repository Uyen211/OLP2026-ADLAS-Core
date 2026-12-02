#!/bin/sh
set -e

if [ -f "/app/infra/database/migrations/runner.py" ] && [ -n "$DATABASE_URL" ]; then
  python /app/infra/database/migrations/runner.py --database-url "$DATABASE_URL" auto-upgrade
fi

exec uvicorn app.main:app --host 0.0.0.0 --port 8080
