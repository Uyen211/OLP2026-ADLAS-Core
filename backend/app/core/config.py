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

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

_PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    PROJECT_NAME: str = "ADLAS Core"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    SECRET_KEY: str = "adlas-default-development-secret-key-32bytes-min"

    # API Configuration
    API_V1_PREFIX: str = "/api/v1"

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://adlas_admin:adlas_secure_password@localhost:5432/adlas_db"

    # Storage
    MINIO_ENDPOINT: str = "http://localhost:9000"
    MINIO_PUBLIC_ENDPOINT: str = "http://localhost:9000"
    MINIO_ROOT_USER: str = "minio_admin"
    MINIO_ROOT_PASSWORD: str = "minio_secure_password"
    MINIO_BUCKET_MATERIALS: str = "adlas-materials"
    MINIO_BUCKET_SUBMISSIONS: str = "adlas-submissions"

    # JWT Authentication
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # AI Configuration (Google Gemini API)
    AI_PROVIDER: str = "gemini"
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-3.6-flash"

    # Kong Gateway Admin URL
    KONG_ADMIN_URL: str = "http://kong:8001"

    # Repomix Ingestion Container Microservice URL
    REPOMIX_SERVICE_URL: str = "http://localhost:3000"

    # File upload & artifact storage directory
    UPLOAD_DIR: str = "/app/uploads"

    model_config = SettingsConfigDict(
        env_file=[str(_PROJECT_ROOT / ".env"), ".env"],
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
