# Changelog

All notable changes to the ADLAS project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Ongoing post-release improvements and community contributions.

## [v1.0.0] - 2026-12-02

First official OLP 2026 open-source release of **ADLAS** (`DX-OS Open-Core` 2-tier architecture + `EBAF` framework).

### Added
- Full **MIT License** (`LICENSE`), `.mailmap` contributor attribution, and standardized 10-line `SPDX-License-Identifier: MIT` headers across all source, SQL, and infrastructure files.
- Complete 5-column third-party inventory (`docs/THIRD_PARTY_NOTICES.md`) separating OSI software libraries, open fonts (`OFL-1.1`, `DejaVu/Bitstream Vera`), and sample data (`CC-BY-4.0`).
- Bundled open font `backend/app/assets/fonts/DejaVuSans.ttf` for cross-platform Vietnamese PDF grade sheet generation.
- GitHub Issue Templates (`.github/ISSUE_TEMPLATE/`), Pull Request Template (`.github/PULL_REQUEST_TEMPLATE.md`), and automated PoF compliance CI workflow (`.github/workflows/pof-ci.yml`).
- Integrated TV1 (`assessment`, `viva`, `speedgrader`, `admin-console`), TV2 (`learning`, `socratic`, `heatmap`, `reporting`), and TV3 (`course`, `examination`, `gradebook`, `attendance`) into a unified platform.
- Integrated live status telemetry from Kong Admin API into `GatewayAdminService` with resilient fallback.
- Added Viva timeout sealing, per-member group Viva sessions, and `InstructorReviewPanel` in `AssignmentDetailPage`.

### Changed
- Replaced `PyMuPDF` (`AGPL-3.0-only`) across all PDF extraction, reporting, and learning modules with OSI-permissive `pypdf`, `reportlab`, and `pypdfium2`.
- Replaced `execSync` shell interpolation and dynamic `npx repomix` download in `infra/repomix-service/server.mjs` with parameterized `execFileSync` and pinned `pnpm-lock.yaml`.
- Centralized `UPLOAD_DIR` and anchored `env_file` in `backend/app/core/config.py`; pinned `docker-compose.yml` image tags (`kong:3.9`, `supabase/studio`, `zenko/cloudserver:8.7.0`) and renamed `minio` service to `storage`.
- Self-hosted frontend fonts via `@fontsource/*` (`OFL-1.1`) and replaced external YouTube `<iframe>` embed with direct external link fallback.
- Replaced regex/TF-IDF document truncation and Ollama dead code with 2-call Gemini REST pipeline + deterministic offline fallback.

### Removed
- Removed unused dependencies (`alembic`, `google-generativeai`, `passlib` wrapper, `qr-scanner`, `@supabase/supabase-js`, `tailwind-merge`, `@fontsource/poppins`, `@fontsource/roboto`).
- Removed external Google Fonts CDN links from `frontend/index.html` and proprietary OS font paths (`arial.ttf`, `times.ttf`) from `pdf_builder.py`.

### Fixed
- Fixed shared `/app/uploads` configuration, Nginx `/api/` proxy, Viva sandbox timer sync, and formula-injection sanitization in CSV/Excel exports.

### Breaking Changes
- Removed `PyMuPDF` (`fitz`) APIs; all PDF text extraction, rendering, and grade report generation now use `pypdf`, `pypdfium2`, and `reportlab`.
- Renamed the Docker Compose object storage service from `minio` to `storage` (`zenko/cloudserver`) and replaced `/minio/health/live` with `/_/healthcheck`.
- Removed `alembic`, `google-generativeai` SDK, `passlib`, `@supabase/supabase-js`, and `tailwind-merge` dependencies.

### Migration Guide
- **Environment & Storage**: Update `.env` to set `UPLOAD_DIR` and `MINIO_ENDPOINT=http://storage:8000` (in Docker) or `http://localhost:9000` (local).
- **PDF & Fonts**: Ensure `backend/app/assets/fonts/DejaVuSans.ttf` is present for Vietnamese PDF exports; no OS-proprietary font installation is required.
- **Repomix Microservice**: Run `pnpm install --frozen-lockfile --prod` inside `infra/repomix-service/` instead of `npm install`.

## [0.1.0-alpha] - 2026-11-21

Initial alpha release of ADLAS (`DX-OS Open-Core` 2-tier architecture + `EBAF` framework).

### Added
- Initial project structure aligned with DX-OS Open-Core architecture.
- Tier 1 Headless PaaS orchestration with Kong Gateway, PostgreSQL 16 (`pgvector`), and S3-compatible object storage.
- Core FastAPI application skeleton with 8 Bounded Contexts and React 18 SPA skeleton.

**Technical Stack**
- Backend: Python 3.11+, FastAPI 0.111.0, SQLAlchemy 2.0 (async), PostgreSQL 16 + `pgvector`
- Frontend: React 18.3.1, TypeScript 5.9, Vite 5.4, Tailwind CSS 3.4, Zustand 5.1, Tiptap 2.27
- Infrastructure: Kong 3.9, GoTrue `v2.158.1`, Zenko CloudServer, Node.js 20 + Repomix `0.2.43`

### Known Limitations
- `GEMINI_API_KEY` is optional; when omitted, AI Gateway operates in deterministic offline fallback mode.
- PostgreSQL 16 with `pgvector` extension must be running and initialized before starting the FastAPI backend.
- Viva oral defense sandbox enforces server-side timers and requires synchronized system clocks in distributed deployments.

[Unreleased]: https://github.com/Uyen211/OLP2026-ADLAS-Core/compare/v1.0.0...HEAD
[v1.0.0]: https://github.com/Uyen211/OLP2026-ADLAS-Core/releases/tag/v1.0.0
[0.1.0-alpha]: https://github.com/Uyen211/OLP2026-ADLAS-Core/releases/tag/v0.1.0-alpha
