# A!HOC

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB.svg)](https://www.python.org/)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB.svg)](https://react.dev/)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-336791.svg)](https://www.postgresql.org/)

A learning management and student competency assessment support platform for higher-education courses.

**Live Demo:** [https://ahoc.leducnguyen.id.vn/](https://ahoc.leducnguyen.id.vn/)

A!HOC is an open-source educational platform designed to address academic integrity and authentic competency evaluation in higher education. Built on a decoupled two-tier modular architecture (`DX-OS Open-Core`), the system combines structured course delivery, Socratic tutoring, code and document ingestion, adaptive Viva oral defense, online examinations, and a human-in-the-loop SpeedGrader with Bayesian competency analytics.

---

## Features

- Interactive course workspace with structured learning materials (PDF, PPTX, DOCX, Markdown, and video checkpoints)
- Three-turn Socratic scaffolding tutor grounded in indexed course documents without direct solution generation
- Multi-artifact project submission pipeline supporting file uploads and public Git repository packing via Repomix
- Structured AI disclosure declarations and isolated Viva oral defense sandbox with per-member group sessions
- Two-pane human-in-the-loop SpeedGrader with AI-proposed rubric evidence and instructor final approval
- Online examination engine with randomized question banks, passcode policies, autosave, and manual grade adjustments
- Four-category weighted gradebook with publication locking, audit provenance, and official PDF/Excel/CSV reporting
- Bayesian mastery heatmap and student progress dashboard backed by PostgreSQL 16 and `pgvector`
- Dedicated Web Admin Console for gateway telemetry, session monitoring, and S3-compatible object storage backups
- Deterministic offline fallback mode when no external AI API key is configured

---

## Technology Stack

### Backend

- Python 3.11+ & FastAPI 0.111.0
- SQLAlchemy 2.0 (async) & AsyncPG 0.29.0
- PostgreSQL 16 with `pgvector`
- `pypdf`, `ReportLab` (`DejaVuSans.ttf`), `pypdfium2`, `openpyxl`, `python-docx`, `python-pptx`

### Frontend

- React 18.3.1 & TypeScript 5.9
- Vite 5.4, Tailwind CSS 3.4, Zustand 5.1, React Router 6
- Tiptap 2.27 (rich text), KaTeX 0.19 (math typesetting), Three.js 0.154 (3D WebGL), Lucide React, `qrcode.react`

### Infrastructure & Services

- Kong API Gateway 3.9 (declarative routing)
- Supabase GoTrue `v2.158.1` (JWT/TOTP auth) & Supabase Studio
- Zenko CloudServer `latest-7.10.19` (S3-compatible object storage)
- Node.js 20+ & Repomix 0.2.43 (repository AST packer microservice)

---

## System Architecture & Diagrams

### Module Architecture & Interactions

![A!HOC 2-Tier Module Architecture](./docs/architecture/system-architecture.png)

### Layered Data Processing Flow

![A!HOC 5-Layer Data Processing Flow](./docs/architecture/layered-data-flow.png)

---

## Project Structure

```text
TLU_TNU/
│
├── 📁 .github/                                   # CI/CD workflows & community templates
│   ├── 📁 ISSUE_TEMPLATE/                        # Bug report & feature request templates
│   ├── 📁 workflows/                             # PoF CI (pof-ci.yml) & Release CD (release.yml)
│   └── PULL_REQUEST_TEMPLATE.md                  # Pull request checklist
│
├── 📁 backend/                                   # FastAPI core application engine
│   ├── 📁 app/
│   │   ├── 📁 assets/fonts/                      # Bundled DejaVuSans.ttf open font
│   │   ├── 📁 core/                              # Config, database, security, exceptions
│   │   ├── 📁 modules/
│   │   │   ├── 📁 ai_gateway/                    # Gemini REST client & deterministic fallback
│   │   │   ├── 📁 analytics/                     # Bayesian heatmap, student dashboard, PDF/XLSX/CSV reporting
│   │   │   ├── 📁 assessment/                    # Assignments, groups, submissions, Repomix ingestion, Viva
│   │   │   ├── 📁 attendance/                    # QR/code check-in sessions, leave requests, exports
│   │   │   ├── 📁 course/                        # Courses, rosters, learning objectives, lifecycle
│   │   │   ├── 📁 examination/                   # Question banks, quiz sessions, grading sync
│   │   │   ├── 📁 gradebook/                     # Weighted categories, locking, calculation provenance
│   │   │   ├── 📁 identity/                      # Authentication, profiles, activation
│   │   │   ├── 📁 learning/                      # Materials, Socratic tutor, section extractor, checkpoints
│   │   │   └── 📁 system/                        # Gateway admin, storage backups, health probes
│   │   └── main.py                               # FastAPI application entry point
│   ├── Dockerfile                                # Backend container configuration
│   ├── docker-entrypoint.sh                      # Auto-migration and Uvicorn startup script
│   └── requirements.txt                          # Python dependencies
│
├── 📁 frontend/                                  # React 18 + TypeScript web client
│   ├── 📁 src/
│   │   ├── 📁 apps/
│   │   │   ├── 📁 admin-console/                 # System administration & monitoring UI
│   │   │   └── 📁 main-app/                      # Instructor & student workspace pages
│   │   ├── 📁 components/                        # Shared UI & Tiptap rich-text editor
│   │   ├── 📁 design-system/                     # Theme tokens & reusable primitives
│   │   ├── 📁 services/                          # Typed HTTP API clients
│   │   ├── 📁 stores/                            # Zustand state stores
│   │   ├── index.css                             # Global Tailwind styles
│   │   └── main.tsx                              # React entry point with self-hosted @fontsource fonts
│   ├── Dockerfile                                # Multi-stage Vite build + Nginx server
│   ├── index.html                                # HTML shell (100% offline-ready)
│   ├── package.json                              # Frontend dependencies and scripts
│   └── pnpm-lock.yaml                            # Pinned frontend lockfile
│
├── 📁 infra/                                     # Infrastructure & supporting services
│   ├── 📁 database/
│   │   ├── 📁 init-scripts/                      # Initial PostgreSQL schemas & seed SQL
│   │   └── 📁 migrations/                        # Ordered SQL migrations & Python runner
│   ├── 📁 gateway/config/kong.yml                # Kong declarative routing configuration
│   └── 📁 repomix-service/                       # Node.js microservice for repository packing
│       ├── Dockerfile
│       ├── package.json
│       ├── pnpm-lock.yaml
│       └── server.mjs
│
├── 📁 data/                                      # Local backup storage directory
├── 📁 demo-assets/                               # Seeded demo courses, PDF/PPTX assets & attributions
├── 📁 docs/                                      # Architecture diagrams, guides, and third-party notices
│   ├── 📁 architecture/                          # Visual system architecture & layered flow PNGs
│   └── THIRD_PARTY_NOTICES.md                    # Complete 5-column dependency & license inventory
│
├── 📁 scripts/                                   # Seeders, contract checks, SPDX & release tooling
├── 📁 tests/                                     # Unit & integration test suites
├── .env.example                                  # Example environment variables
├── .mailmap                                      # Contributor attribution map
├── CHANGELOG.md                                  # Versioned release history
├── CONTRIBUTING.md                               # Contribution guidelines
├── COPYRIGHT.txt                                 # Third-party library & data copyright notice
├── docker-compose.yml                            # Multi-container platform orchestration
├── LICENSE                                       # MIT License full text
├── Makefile                                      # Developer task shortcuts
└── README.md                                     # Main project documentation
```

---

## Usage

### 1. System Requirements

**Local Development**

- Python 3.11 or later
- Node.js 20.x or later and `pnpm` 9.x+
- PostgreSQL 16 with `pgvector` extension

**For Docker Deployment**

- Docker Engine 24.0+
- Docker Compose 2.20+

---

### 2. Clone the Project

```bash
# Clone repository
git clone https://github.com/Uyen211/TLU_TNU.git

# Move into project directory
cd TLU_TNU
```

---

### 3. Running the Project

#### 3.1 Manual Setup

##### Configure Environment Variables

**PowerShell (Windows)**

```powershell
Copy-Item .env.example .env
$env:DATABASE_URL = "postgresql+asyncpg://adlas_admin:adlas_secure_password@localhost:5432/adlas_db"
$env:UPLOAD_DIR   = "$PWD\uploads"
$env:GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"   # Optional: omit to use deterministic offline fallback
```

**Linux/macOS**

```bash
cp .env.example .env
export DATABASE_URL="postgresql+asyncpg://adlas_admin:adlas_secure_password@localhost:5432/adlas_db"
export MINIO_ENDPOINT="http://localhost:9000"
export REPOMIX_SERVICE_URL="http://localhost:3000"
export UPLOAD_DIR="$(pwd)/uploads"
export GEMINI_API_KEY="YOUR_GEMINI_API_KEY"   # Optional: omit to use deterministic offline fallback
```

##### Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate

# Install dependencies and run server
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

API & Swagger UI available at: **http://localhost:8080/docs**

##### Repomix Microservice Setup

```bash
# Navigate to repomix-service
cd infra/repomix-service

# Install dependencies and start service
pnpm install --frozen-lockfile --prod
node server.mjs
```

Service available at: **http://localhost:3000**

##### Frontend Setup

```bash
# Navigate to frontend
cd frontend

# Install dependencies
pnpm install --frozen-lockfile

# Typecheck and start development server
pnpm run lint
pnpm run dev
```

Application available at: **http://localhost:3000** (or **http://localhost:5174** in Docker)

---

#### 3.2 Docker Deployment

##### Create the `.env` File

In the project root, prepare `.env` from the template:

```bash
cp .env.example .env   # Edit values if customizing ports, credentials, or GEMINI_API_KEY
```

##### Running Docker Deployment

Navigate to the project root and start all services:

```bash
cd TLU_TNU
docker compose up --build -d
```

This will:

- Build the `backend`, `frontend`, and `repomix` images from source
- Start PostgreSQL 16 (`pgvector`), Kong Gateway, GoTrue Auth, Supabase Studio, and Zenko CloudServer S3
- Create the private Docker network `adlas-network`
- Expose the configured service ports

##### Verify Running Containers

```bash
docker ps
```

You should see:

| Service | Container | Port | Description |
| :--- | :--- | :---: | :--- |
| `kong` | `adlas-gateway` | `8002` | Central edge routing & API Gateway |
| `backend` | `adlas-backend` | `8080` | FastAPI core engine & Swagger UI |
| `frontend` | `adlas-frontend` | `5174` | React SPA & Web Admin Console (Nginx) |
| `studio` | `adlas-studio` | `54323` | Database administration UI |
| `postgres` | `adlas-postgres` | `5432` | PostgreSQL 16 + `pgvector` |
| `storage` | `adlas-storage` | `9000` | Zenko CloudServer S3-compatible storage |
| `repomix` | `adlas-repomix` | `3001` | Isolated repository XML packer |

---

### 4. Database Migrations, Seed Data & Testing

Run the commands below from the Core repository root. Demo assets are included in this checkout.

#### Database migrations

After starting the stack as described in section 3.2, wait for the backend to finish starting. The backend entrypoint applies pending migrations on startup. To run the migration runner explicitly:

```bash
docker compose exec backend sh -c 'python infra/database/migrations/runner.py --database-url "$DATABASE_URL" auto-upgrade'
```

#### Seed the demo database

Use a development or demo database. Copy the seeder and its assets into the running backend, then check the assets before writing demo data:

```bash
docker compose exec backend mkdir -p /app/scripts /tmp/olp_assets
docker compose cp scripts/seed_demo.py backend:/app/scripts/seed_demo.py
docker compose cp demo-assets/. backend:/tmp/olp_assets/
docker compose exec backend python scripts/seed_demo.py --assets-dir /tmp/olp_assets --profile p1 --dry-run
docker compose exec backend python scripts/seed_demo.py --assets-dir /tmp/olp_assets --profile p1
```

The dry run reports `dry_run_ok`. A successful full seed reports `SEEDED_P0_OK` and `SEEDED_P1_OK`. Open the application at [http://localhost:5174](http://localhost:5174), sign in as the lecturer listed below, and look for IT201, IT301, and IT401. Use `--profile p0` in both commands for the lightweight IT301 demo.

For a manual setup, activate the backend virtual environment and configure `DATABASE_URL` and `UPLOAD_DIR` as in section 3.1. From the Core root, run the migration runner with your configured database URL, then run `python scripts/seed_demo.py --assets-dir demo-assets --profile p1`.

The [asset credits and license notices](demo-assets/07-manifest/ATTRIBUTIONS.md) apply to redistributed demo assets.

#### Run tests

From the Core root, with the backend virtual environment active and frontend dependencies installed as in section 3.1:

```bash
python scripts/verify_copyright_headers.py
python -m pytest tests/unit/
pnpm --dir frontend test
```

---

### 5. Demo Accounts

All seeded demo accounts share the password **`OlpDemo2026!`** (courses: `IT301`, `IT201`, `IT401`):

| Role | Email | Persona / Demo Scenario |
|---|---|---|
| **Admin** | `olp.admin@example.com` | System Administrator (`ADMIN` role, monitoring & storage) |
| **Lecturer** | `olp.gv01@example.com` | Instructor for all 3 courses (`IT301`, `IT201`, `IT401`) |
| **Student (A)** | `olp.sv01@example.com` .. `olp.sv05@example.com` | High Performer (`GRADED`, `MASTERED`) |
| **Student (B)** | `olp.sv06@example.com` .. `olp.sv10@example.com` | AI-Assisted Competent (`VIVA_COMPLETED`, ready for SpeedGrader) |
| **Student (C)** | `olp.sv11@example.com` .. `olp.sv14@example.com` | Evidence Discrepancy (`VIVA_COMPLETED`, flagged for review) |
| **Student (D)** | `olp.sv15@example.com` .. `olp.sv19@example.com` | Improving Learner (3-turn Socratic Tutor history) |
| **Student (E)** | `olp.sv20@example.com` .. `olp.sv24@example.com` | Struggling Learner (triggers `BLIND_SPOT` on Heatmap) |
| **Student (F)** | `olp.sv25@example.com` .. `olp.sv27@example.com` | At-Risk / Inactive (`ABSENT_UNEXCUSED`, missing work, notifications) |
| **Student (G)** | `olp.sv28@example.com` .. `olp.sv30@example.com` | Collaborative (`IT401` Group 3, Peer Review & Member Viva) |

---

## Core REST API Endpoints

Base URL (via Kong Gateway): **http://localhost:8002/api/v1** (or direct backend **http://localhost:8080/api/v1**). Interactive OpenAPI/Swagger documentation is available at `/docs` and ReDoc at `/redoc`.

### 1. System Health & Telemetry (`/health`, `/system`)

- `GET /health` & `GET /api/v1/health` — Verify backend service status, active environment, and AI provider mode.
- `GET /api/v1/system/infrastructure/health` — Inspect health status across PostgreSQL, Kong Gateway, Zenko CloudServer storage, and Repomix service.

### 2. Identity & Authentication (`/auth`)

- `POST /api/v1/auth/register` — Register a new user account (`email`, `password`, `full_name`, `role`).
- `POST /api/v1/auth/login` — Authenticate and receive JWT access and refresh tokens.
- `POST /api/v1/auth/refresh` — Refresh an expired access token.
- `GET /api/v1/auth/me` & `PATCH /api/v1/auth/profile` — Retrieve or update the authenticated user's profile.

### 3. Courses & Attendance (`/courses`, `/attendance`)

- `GET /api/v1/courses` & `POST /api/v1/courses` — List enrolled/taught courses or create a new course.
- `GET /api/v1/courses/{course_id}` & `PUT /api/v1/courses/{course_id}/syllabus` — Retrieve course details or update syllabus and learning objectives.
- `POST /api/v1/courses/clone` — Clone a course from an existing template.
- `POST /api/v1/attendance/sessions` & `POST /api/v1/attendance/check-in` — Create QR/code check-in sessions and record student attendance.

### 4. Learning Materials & Socratic Tutor (`/learning`)

- `GET /api/v1/learning/courses/{course_id}/materials` — List structured course learning materials (PDF, PPTX, DOCX, Markdown, video).
- `POST /api/v1/learning/materials/{material_id}/tutor/dialogue` — Conduct a 3-turn grounded Socratic scaffolding dialogue without direct answer spoilers.

### 5. Assessments, Repomix Ingestion & Viva (`/assessments`)

- `GET /api/v1/assessments/courses/{course_id}/assignments` — List assignments in a course.
- `POST /api/v1/assessments/milestones/{milestone_id}/submission-drafts` — Create a multi-artifact submission draft (file upload or public Git repository).
- `POST /api/v1/assessments/submission-drafts/{draft_id}/submit` — Finalize submission with AI disclosure declaration and trigger Viva preparation.

### 6. Examinations, Gradebook & Analytics (`/examinations`, `/gradebook`, `/courses/{course_id}/heatmap`)

- `GET /api/v1/examinations/courses/{course_id}/exams` — List online examinations, question banks, and attempt policies.
- `GET /api/v1/gradebook/courses/{course_id}` — Retrieve weighted four-category gradebook, publication lock status, and calculation provenance.
- `GET /api/v1/courses/{course_id}/heatmap` & `POST /api/v1/courses/{course_id}/heatmap/recompute` — Query or recompute Bayesian mastery heatmaps across Learning Objectives.
- `GET /api/v1/courses/{course_id}/at-risk` — List at-risk students flagged by Bayesian competency analytics.
- `GET /api/v1/courses/{course_id}/analytics/student-dashboard` — Retrieve student progress and competency breakdown.

---

## Contributing

We welcome contributions from the community. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for details on our code of conduct, coding standards, Conventional Commits format, and the process for submitting pull requests.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details. Third-party library, font, and dataset copyright notices are documented in [COPYRIGHT.txt](./COPYRIGHT.txt) and [docs/THIRD_PARTY_NOTICES.md](./docs/THIRD_PARTY_NOTICES.md).

---

## Authors

- **TLU-TNU** (Thuy Loi University) – `Nguyễn Hà Phương Uyên`, `Lê Đức Nguyên`, `Nguyễn Thị Phương Thảo`
- **Repository:** [https://github.com/Uyen211/TLU_TNU](https://github.com/Uyen211/TLU_TNU)
