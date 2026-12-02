# ADLAS: Interactive Learning and Multi-Dimensional Competency Assessment Platform

Project for Vietnam Student Olympiad in Informatics (OLP) 2026 - Open Source Software Track
Core Architecture: DX-OS Open-Core (2-Tier Architecture: Headless PaaS and Process x Intelligence Application)
Theoretical Framework: EBAF (Evidence-Based Adaptive Assessment Framework)
Software License: MIT License (Zero Proprietary Dependencies)

---

## 1. Overview

ADLAS is an educational platform designed to resolve academic integrity challenges in higher education. The system shifts from evaluating solely summative products to continuous, evidence-based assessment.

Key Highlights:
- Transparent AI Disclosure: Structured declarations of AI assistance levels.
- Adaptive Viva Defense Sandbox: Isolated evaluation environment with clipboard restrictions.
- Socratic Scaffolding: Progressive guidance preventing direct solution generation.
- Human-in-the-Loop Governance: AI generates proposed evidence; instructors maintain final approval authority via a two-pane SpeedGrader with independently collapsible panes and separate Viva/Grading tabs.

---

## 2. System Architecture

The project follows a Modular Monolith architecture decoupled into two tiers:
- Tier 1 (Headless PaaS): Core services running headlessly (Identity, Kong API Gateway, Multi-Schema PostgreSQL 16, MinIO S3 Storage, In-process Event Bus). Includes a dedicated Web Admin Console for system administrators.
- Tier 2 (Application Tier): Business logic implemented in Python 3.11+ FastAPI across 8 Bounded Contexts, with a React 18 Single Page Application client for instructors and students.
- AI Gateway: Dual-mode architecture supporting Google Gemini API (default development mode with zero host RAM overhead) and local Ollama inference runtime.

---

## 3. Network and Port Matrix

| Service | Port | Protocol | Description |
| :--- | :---: | :---: | :--- |
| Kong API Gateway | 8000 | HTTP | Central edge routing and reverse proxy |
| FastAPI Backend | 8080 | HTTP | Core business engine and API documentation |
| React Web Application | 5173 | HTTP | Primary application for teachers and students |
| Web Admin Console | 5174 | HTTP | System administration interface for Tier 1 |
| PostgreSQL Database | 5432 | TCP | Relational and vector storage (7 schemas) |
| MinIO Storage Console | 9001 | HTTP | Object storage management interface |

---

## 4. Quick Start (Building and Running from Source)

### Prerequisites
- Docker Engine >= 24.0 and Docker Compose >= 2.20
- Python >= 3.11
- Node.js >= 18.0 and pnpm >= 8.0

### Step 1: Clone Repository and Configure Environment
```bash
git clone <repository-url>
cd repo-chinh
cp .env.example .env
```

Note: Configure `GEMINI_API_KEY` in `.env` to enable AI capabilities with zero server memory footprint.

### Step 2: Launch Platform Services
```bash
docker compose up -d
```

### Step 3: Run Seed Data Script
```bash
python scripts/seed_data.py --profile demo
```

Seed profiles:
- `golden`: an isolated 8-student Gradebook course with 4 groups, 9 columns, and independent expected results for drop-lowest, CUSTOM milestone weights, MULTIPLIER, missing data, rounding, and hurdle outcomes.
- `demo`: full TV1/TV3 demo data and isolated API test accounts.
- `volume --students 40`: demo data plus a deterministic number of enrolled pagination users (1–500).
- `verify`: check core seeded users/courses and print database counts without changing data.

Run through Docker with the repository mounted when using the packaged backend image:
```powershell
docker compose run --rm --no-deps -v "${PWD}:/workspace" -w /workspace/backend backend python /workspace/scripts/seed_data.py --profile demo
docker compose run --rm --no-deps -v "${PWD}:/workspace" -w /workspace/backend backend python /workspace/scripts/seed_data.py --profile verify
```

### Step 4: Access Interfaces
- Main Application: `http://localhost:5173`
- Web Admin Console: `http://localhost:5174`
- API Documentation (Swagger): `http://localhost:8080/docs`

---

## 5. Applying Database Changes to Existing Volumes

PostgreSQL runs files in `infra/database/init-scripts` automatically only when its data volume is initialized for the first time. A database that already has a `postgres_data` volume does not pick up newly added init scripts when containers restart.

Before updating an existing environment, place the application in maintenance/read-only mode and save a PostgreSQL backup outside the database container:

```bash
docker compose exec -T postgres sh -lc 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > adlas-before-gradebook-lock.dump
```

Apply migrations in order and stop on the first SQL error. The latest additive migrations add notifications and group requests, submission summaries and member Viva records, attendance sessions and attempt timelines, grade provenance and objective mappings, plus milestone metadata and auditable group leader elections. The scripts are safe to replay; existing rows are retained and pre-migration grades are marked `LEGACY`:

```bash
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/16-gradebook-publication-locking.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/17-gradebook-lock-write-serialization.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/20-notifications-and-group-join-requests.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/21-submission-summaries-and-member-viva.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/22-attendance-tokens-and-exam-activity.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/23-grade-source-and-learning-objective-mappings.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/24-grade-evidence-and-manual-exam-adjustments.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/25-gradebook-four-categories.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/26-gradebook-category-calculation-evidence.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/27-attendance-policy.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/28-milestone-group-workflows.sql'
docker compose exec -T postgres sh -lc 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /docker-entrypoint-initdb.d/29-group-history-delete-policy.sql'
```

Verify that the request table and grade/roster guard triggers exist before deploying the backend that exposes publication and emergency-unlock endpoints:

```bash
docker compose exec -T postgres sh -lc 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT to_regclass('\''gradebook.gradebook_unlock_requests'\''); SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname LIKE '\''trg_guard_lock_%'\'';"'
```

There are no destructive down migrations for scripts 16–17 or 20–24. If deployment must be rolled back, stop application writes and restore the pre-migration backup into a separately verified database, then switch the application back only after checking the restored schema and data. Do not manually drop the unlock table, lock triggers, notification records, attendance evidence, grade history, or manual exam adjustments. Fresh/replay rehearsal passed on the local database; run the same procedure against an anonymized production snapshot before a real deployment.

## 6. Development Standards and Governance

- Formatting: Ruff (Backend) and ESLint/Prettier (Frontend).
- Commit Convention: Conventional Commits (`feat`, `fix`, `docs`, `refactor`, `test`, `chore`).
- Documentation Style: Academic engineering standard without emojis or informal icons.
- License Compliance: Every source file contains standard copyright and license headers.

---

## License

This project (**ADLAS**) is released as Free and Open Source Software under the **MIT License** (an OSI-approved permissive open-source license) to encourage unrestricted educational use, study, modification, redistribution, and community collaboration.

- Full license text: [LICENSE](./LICENSE)
- Third-party open-source notices and font asset attributions (including SIL OFL-1.1 fonts): [docs/THIRD_PARTY_NOTICES.md](./docs/THIRD_PARTY_NOTICES.md)

