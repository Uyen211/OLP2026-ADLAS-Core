# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![OLP 2026](https://img.shields.io/badge/OLP%202026-Open%20Source%20Track-blue.svg)](https://github.com/Uyen211/OLP2026-ADLAS-Core)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB.svg)](https://www.python.org/)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB.svg)](https://react.dev/)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-336791.svg)](https://www.postgresql.org/)

**ADLAS** is an open-source educational platform built for the **Vietnam Student Olympiad in Informatics (OLP) 2026 – Open Source Software Track** under the theme *Digital Transformation Operating System (`DX-OS Open-Core`)*. Based on the **EBAF (Evidence-Based Adaptive Assessment Framework)**, ADLAS shifts higher-education evaluation from static summative grading to continuous, transparent, evidence-grounded competency assessment.

- **Team:** **ADLAS Team** — **Thuy Loi University**
- **Members:** `Nguyễn Thị Phương Thảo`, `Nguyễn Hà Phương Uyên`, `Lê Đức Nguyên`
- **Repository:** [https://github.com/Uyen211/OLP2026-ADLAS-Core](https://github.com/Uyen211/OLP2026-ADLAS-Core)

---

## 1. Overview & Features

- **Transparent AI Disclosure:** Structured student declarations of AI assistance levels per submission.
- **Adaptive Viva Defense Sandbox:** Isolated oral-defense verification environment with clipboard restrictions and per-member group Viva sessions.
- **Socratic Scaffolding:** Progressive 3-turn guidance grounded in course materials without direct solution generation.
- **Human-in-the-Loop SpeedGrader:** Two-pane grading workspace where AI proposes rubric evidence and instructors retain final approval authority.
- **Bayesian Class Heatmap & Academic Reporting:** Competency tracking with official A4-landscape PDF (`ReportLab` + `DejaVuSans`), Excel (`openpyxl`), and formula-sanitized CSV exports.
- **100% OSI-Compliant & Self-Hosted:** Zero proprietary runtime dependencies, self-hosted fonts (`@fontsource/*`, `DejaVuSans.ttf`), and deterministic offline fallback when no external AI key is configured.

---

## 2. System Architecture & Diagrams

ADLAS follows a **Modular Monolith** architecture decoupled into **2 Tiers** (`DX-OS Open-Core`):

### 2.1. Module Architecture & Interactions

```mermaid
flowchart LR
  subgraph Client["Tier 2: Presentation (React 18 + Vite + Nginx)"]
    MainApp["Main App (Student & Instructor)"]
    AdminUI["Web Admin Console"]
  end

  subgraph Gateway["Tier 1: Edge & Auth (Headless PaaS)"]
    Kong["Kong API Gateway (:8002)"]
    GoTrue["Supabase GoTrue Auth (:9999)"]
  end

  subgraph Core["Tier 2: FastAPI Core Engine (:8080)"]
    Identity["identity"]
    Course["course"]
    Learning["learning"]
    Assessment["assessment"]
    Exam["examination"]
    Gradebook["gradebook"]
    Analytics["analytics"]
    System["system & ai_gateway"]
  end

  subgraph Infra["Tier 1 & 4: Data, Storage & Preprocessing"]
    PG[("PostgreSQL 16 + pgvector (:5432)")]
    S3[("Zenko CloudServer S3 (:9000)")]
    Repomix["Repomix Service (:3001)"]
    Gemini["Google Gemini REST API / Offline Fallback"]
  end

  MainApp --> Kong
  AdminUI --> Kong
  Kong --> GoTrue
  Kong --> Core
  Identity --> GoTrue
  Assessment --> Repomix
  Assessment --> S3
  Learning --> S3
  System --> Gemini
  Core --> PG
```

### 2.2. Layered Data Processing Flow

```mermaid
flowchart TD
  L1["Layer 1 — UI Client (React 18, Tiptap, KaTeX, QRCode)"]
  L2["Layer 2 — API Gateway & Identity (Kong Declarative Routing + GoTrue JWT/TOTP)"]
  L3["Layer 3 — Business Bounded Contexts (FastAPI Async Routers & Services)"]
  L4["Layer 4 — Ingestion & AI Processing (pypdf, python-docx, python-pptx, Repomix XML, Gemini/Fallback)"]
  L5["Layer 5 — Persistence & Object Storage (Multi-Schema PostgreSQL 16 + Zenko CloudServer S3)"]

  L1 -->|"HTTPS / REST JSON"| L2
  L2 -->|"Verified JWT Claims"| L3
  L3 -->|"Files / Git Repo"| L4
  L4 -->|"Structured Evidence & Embeddings"| L3
  L3 -->|"AsyncPG SQL & S3 Presigned/Object I/O"| L5
```

---

## 3. Network and Port Matrix

| Service | Container | Host Port | Protocol | Description |
| :--- | :--- | :---: | :---: | :--- |
| **Kong API Gateway** | `adlas-gateway` | `8002` | HTTP | Central edge routing and reverse proxy (`KONG_HTTP_PORT`) |
| **FastAPI Backend** | `adlas-backend` | `8080` | HTTP | Core business engine & OpenAPI Swagger (`/docs`) |
| **React Web App** | `adlas-frontend` | `5174` | HTTP | Main application & Admin Console (`FRONTEND_PORT`) |
| **Supabase Studio** | `adlas-studio` | `54323` | HTTP | Database administration UI (`STUDIO_PORT`) |
| **PostgreSQL 16** | `adlas-postgres` | `5432` | TCP | Relational & `pgvector` database (`POSTGRES_PORT`) |
| **S3 Object Storage** | `adlas-storage` | `9000` | HTTP | Zenko CloudServer S3-compatible storage (`STORAGE_PORT`) |
| **Repomix Service** | `adlas-repomix` | `3001` | HTTP | Isolated repository XML packer (`REPOMIX_PORT`) |

---

## 4. Usage & Building From Source

### 4.1. System Requirements

- **Docker Deployment:** Docker Engine `>= 24.0` and Docker Compose `>= 2.20`
- **Local Build From Source:** Python `>= 3.11`, Node.js `>= 20.0`, `pnpm >= 9.0`, PostgreSQL `16`

### 4.2. Clone & Configure Environment

```bash
git clone https://github.com/Uyen211/OLP2026-ADLAS-Core.git
cd OLP2026-ADLAS-Core
cp .env.example .env
```

*(Optional)* Set `GEMINI_API_KEY` in `.env` to enable live Google Gemini responses. When omitted, ADLAS automatically runs in deterministic offline fallback mode with zero external AI dependency.

### 4.3. Manual Build & Run From Source

**Backend (FastAPI):**
```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate | Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

**Frontend (React + Vite):**
```bash
cd frontend
pnpm install --frozen-lockfile
pnpm run lint
pnpm run build
```

**Repomix Microservice:**
```bash
cd infra/repomix-service
pnpm install --frozen-lockfile --prod
node server.mjs
```

### 4.4. Docker Deployment (Full Stack)

```bash
docker compose up --build -d
docker compose ps
```

Access the interfaces:
- **Main Application:** `http://localhost:5174`
- **API Gateway:** `http://localhost:8002`
- **Backend Swagger Docs:** `http://localhost:8080/docs`
- **Database Studio:** `http://localhost:54323`

### 4.5. Database Migrations & Seed Data

PostgreSQL executes `infra/database/init-scripts/*.sql` on first volume initialization. To apply incremental migrations or seed demo data:

```bash
python infra/database/migrations/runner.py --database-url "$DATABASE_URL" auto-upgrade
python scripts/seed_data.py --profile demo
python scripts/seed_data.py --profile verify
```

### 4.6. Running Automated Tests & Compliance Checks

```bash
python scripts/verify_copyright_headers.py
pytest tests/unit/
pnpm --dir frontend test
```

---

## 5. Contributing

We welcome contributions from the open-source community. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for coding standards, Conventional Commits guidelines, and the Pull Request process, and track issues on [GitHub Issues](https://github.com/Uyen211/OLP2026-ADLAS-Core/issues).

---

## 6. License & Data Licensing

- **Source Code (`MIT License`):** All ADLAS source code is released under the **MIT License** (OSI-approved) — see [LICENSE](./LICENSE).
- **Third-Party Libraries, Fonts & Data Assets:** Open-source dependency attributions, container images, font licenses (`OFL-1.1`, `DejaVu/Bitstream Vera`), and sample/seed data licenses (`CC-BY-4.0`) are documented in [docs/THIRD_PARTY_NOTICES.md](./docs/THIRD_PARTY_NOTICES.md).
