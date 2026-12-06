<!--
A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
SPDX-License-Identifier: MIT
@copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
-->

# Third-Party Open-Source Software, Data & Font Notices

All A!HOC source code is copyright by the original authors and released under the **MIT License** (see [LICENSE](../LICENSE)).

This project strictly adheres to **OSI-approved open-source licensing** (zero proprietary, zero ethical-source, and zero AGPL/GPL copyleft conflicts). Below is the complete inventory of third-party software libraries, infrastructure Docker images, and open data/font assets used across A!HOC.

---

## 1. Backend Libraries (`backend/requirements.txt` — Python)

| No. | Library | Version | License (SPDX) | Description & Source |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `asyncpg` | `0.29.0` | `Apache-2.0` | An asyncio PostgreSQL driver — [GitHub](https://github.com/MagicStack/asyncpg) |
| 2 | `bcrypt` | `5.1.0` | `Apache-2.0` | Modern password hashing for software and servers — [GitHub](https://github.com/pyca/bcrypt/) |
| 3 | `boto3` | `1.44.17` | `Apache-2.0` | The AWS SDK for Python (Boto3) — [GitHub](https://github.com/boto/boto3) |
| 4 | `fastapi` | `0.111.0` | `MIT` | FastAPI framework, high performance, ready for production — [GitHub](https://github.com/tiangolo/fastapi) |
| 5 | `httpx` | `0.27.0` | `BSD-3-Clause` | Next-generation HTTP client for Python — [GitHub](https://github.com/encode/httpx) |
| 6 | `openpyxl` | `3.1.5` | `MIT` | Python library to read/write Excel 2010 xlsx/xlsm files — [Homepage](https://foss.heptapod.net/openpyxl/openpyxl) |
| 7 | `pydantic` | `2.7.4` | `MIT` | Data validation using Python type hints — [GitHub](https://github.com/pydantic/pydantic) |
| 8 | `pydantic-settings` | `2.3.4` | `MIT` | Settings management using Pydantic — [GitHub](https://github.com/pydantic/pydantic-settings) |
| 9 | `pypdf` | `7.2.0` | `BSD-3-Clause` | Pure-Python PDF library for text extraction and splitting/merging PDFs — [GitHub](https://github.com/py-pdf/pypdf) |
| 10 | `pypdfium2` | `5.15.2` | `Apache-2.0` | Python bindings to PDFium for rendering PDF pages to images (chosen under Apache-2.0; upstream dual-licensed Apache-2.0/BSD-3-Clause) — [GitHub](https://github.com/pypdfium2-team/pypdfium2) |
| 11 | `pytest` | `8.2.2` | `MIT` | Simple, powerful testing framework with Python — [GitHub](https://github.com/pytest-dev/pytest) |
| 12 | `pytest-asyncio` | `0.23.7` | `Apache-2.0` | Pytest support for asyncio — [GitHub](https://github.com/pytest-dev/pytest-asyncio) |
| 13 | `python-docx` | `1.2.0` | `MIT` | Create, read, and update Microsoft Word `.docx` files — [GitHub](https://github.com/python-openxml/python-docx) |
| 14 | `python-jose` | `3.3.0` | `MIT` | JOSE implementation in Python — [GitHub](https://github.com/mpdavis/python-jose/) |
| 15 | `python-multipart` | `0.0.9` | `Apache-2.0` | Streaming multipart parser for Python — [GitHub](https://github.com/andrew-d/python-multipart) |
| 16 | `python-pptx` | `0.6.23` | `MIT` | Generate and manipulate Open XML PowerPoint (`.pptx`) files — [GitHub](https://github.com/scanny/python-pptx) |
| 17 | `reportlab` | `5.1.3` | `BSD-3-Clause` | ReportLab Toolkit for programmatic PDF generation — [Homepage](https://www.reportlab.com/) |
| 18 | `ruff` | `0.5.0` | `MIT` | Extremely fast Python linter and code formatter — [GitHub](https://github.com/astral-sh/ruff) |
| 19 | `SQLAlchemy` | `2.0.31` | `MIT` | Python SQL toolkit and Object Relational Mapper — [Homepage](https://www.sqlalchemy.org) |
| 20 | `transitions` | `0.9.1` | `MIT` | Lightweight, object-oriented Python state machine — [GitHub](https://github.com/pytransitions/transitions) |
| 21 | `uvicorn` | `0.30.1` | `BSD-3-Clause` | Lightning-fast ASGI server — [GitHub](https://github.com/encode/uvicorn) |

---

## 2. Frontend Libraries (`frontend/package.json` — React / TypeScript)

### 2.1. Runtime Dependencies

| No. | Library | Version | License (SPDX) | Description & Source |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `@fontsource/be-vietnam-pro` | `5.3.0` | `OFL-1.1` | Self-hosted Be Vietnam Pro font package — [Homepage](https://fontsource.org/fonts/be-vietnam-pro) |
| 2 | `@fontsource/dm-sans` | `5.3.0` | `OFL-1.1` | Self-hosted DM Sans font package — [Homepage](https://fontsource.org/fonts/dm-sans) |
| 3 | `@fontsource/jetbrains-mono` | `5.3.0` | `OFL-1.1` | Self-hosted JetBrains Mono font package — [Homepage](https://fontsource.org/fonts/jetbrains-mono) |
| 4 | `@fontsource/outfit` | `5.3.0` | `OFL-1.1` | Self-hosted Outfit font package — [Homepage](https://fontsource.org/fonts/outfit) |
| 5 | `@fontsource/patrick-hand` | `5.3.0` | `OFL-1.1` | Self-hosted Patrick Hand font package — [Homepage](https://fontsource.org/fonts/patrick-hand) |
| 6 | `@fontsource/space-grotesk` | `5.3.0` | `OFL-1.1` | Self-hosted Space Grotesk font package — [Homepage](https://fontsource.org/fonts/space-grotesk) |
| 7 | `@tiptap/extension-table` | `2.27.3` | `MIT` | Table extension for Tiptap — [Homepage](https://tiptap.dev) |
| 8 | `@tiptap/extension-table-cell` | `2.27.3` | `MIT` | Table cell extension for Tiptap — [Homepage](https://tiptap.dev) |
| 9 | `@tiptap/extension-table-header` | `2.27.3` | `MIT` | Table header extension for Tiptap — [Homepage](https://tiptap.dev) |
| 10 | `@tiptap/extension-table-row` | `2.27.3` | `MIT` | Table row extension for Tiptap — [Homepage](https://tiptap.dev) |
| 11 | `@tiptap/react` | `2.27.3` | `MIT` | React components for Tiptap — [Homepage](https://tiptap.dev) |
| 12 | `@tiptap/starter-kit` | `2.27.3` | `MIT` | Starter kit for Tiptap — [Homepage](https://tiptap.dev) |
| 13 | `clsx` | `2.1.1` | `MIT` | Tiny utility for constructing `className` strings conditionally — [GitHub](https://github.com/lukeed/clsx) |
| 14 | `katex` | `0.19.1` | `MIT` | Fast math typesetting for the web (fonts in `dist/fonts/` licensed `OFL-1.1`) — [Homepage](https://katex.org) |
| 15 | `lucide-react` | `0.383.0` | `ISC` | Lucide icon library package for React applications — [Homepage](https://lucide.dev) |
| 16 | `qrcode.react` | `4.2.0` | `ISC` | React component to generate QR codes — [Homepage](https://zpao.github.io/qrcode.react) |
| 17 | `react` | `18.3.1` | `MIT` | JavaScript library for building user interfaces — [Homepage](https://react.dev/) |
| 18 | `react-dom` | `18.3.1` | `MIT` | React package for working with the DOM — [Homepage](https://react.dev/) |
| 19 | `react-router-dom` | `6.30.6` | `MIT` | Declarative routing for React web applications — [GitHub](https://github.com/remix-run/react-router) |
| 20 | `three` | `0.154.0` | `MIT` | JavaScript 3D library for WebGL rendering — [Homepage](https://threejs.org) |
| 21 | `zustand` | `5.1.0` | `MIT` | State management in React — [GitHub](https://github.com/pmndrs/zustand) |

### 2.2. DevDependencies (Build, Typecheck, Test)

| No. | Library | Version | License (SPDX) | Description & Source |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `@axe-core/playwright` | `4.14.1` | `MPL-2.0` | Accessibility testing integration for Playwright (dev/test only) — [GitHub](https://github.com/dequelabs/axe-core-npm) |
| 2 | `@playwright/test` | `1.65.1` | `Apache-2.0` | End-to-end browser testing framework — [Homepage](https://playwright.dev) |
| 3 | `@testing-library/jest-dom` | `6.9.1` | `MIT` | Custom DOM matchers for tests — [GitHub](https://github.com/testing-library/jest-dom) |
| 4 | `@testing-library/react` | `15.0.7` | `MIT` | React DOM testing utilities — [GitHub](https://github.com/testing-library/react-testing-library) |
| 5 | `@types/katex` | `0.16.8` | `MIT` | TypeScript definitions for KaTeX — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 6 | `@types/node` | `20.19.43` | `MIT` | TypeScript definitions for Node.js — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 7 | `@types/react` | `18.3.31` | `MIT` | TypeScript definitions for React — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 8 | `@types/react-dom` | `18.3.7` | `MIT` | TypeScript definitions for ReactDOM — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 9 | `@types/three` | `0.154.0` | `MIT` | TypeScript definitions for Three.js — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 10 | `@vitejs/plugin-react` | `4.7.0` | `MIT` | Official Vite plugin for React — [GitHub](https://github.com/vitejs/vite-plugin-react) |
| 11 | `autoprefixer` | `10.7.0` | `MIT` | PostCSS plugin to parse CSS and add vendor prefixes — [GitHub](https://github.com/postcss/autoprefixer) |
| 12 | `jsdom` | `24.1.3` | `MIT` | JavaScript implementation of web standards for testing — [GitHub](https://github.com/jsdom/jsdom) |
| 13 | `postcss` | `8.5.33` | `MIT` | Tool for transforming styles with JS plugins — [Homepage](https://postcss.org/) |
| 14 | `tailwindcss` | `3.4.19` | `MIT` | Utility-first CSS framework — [Homepage](https://tailwindcss.com) |
| 15 | `typescript` | `5.9.3` | `Apache-2.0` | Typed superset of JavaScript — [Homepage](https://www.typescriptlang.org/) |
| 16 | `vite` | `5.4.21` | `MIT` | Native-ESM powered web dev build tool — [Homepage](https://vite.dev) |
| 17 | `vitest` | `1.6.1` | `MIT` | Unit testing framework powered by Vite — [GitHub](https://github.com/vitest-dev/vitest) |

---

## 3. Infra Microservice (`infra/repomix-service/package.json`)

| No. | Library | Version | License (SPDX) | Description & Source |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `express` | `4.22.3` | `MIT` | Fast, minimalist web framework for Node.js — [Homepage](https://expressjs.com/) |
| 2 | `repomix` | `0.2.43` | `MIT` | Repository packer for AI ingestion — [GitHub](https://github.com/yamadashy/repomix) |

---

## 4. Infrastructure Docker Images (`docker-compose.yml` & `Dockerfile`)

| No. | Image | Version | License (SPDX) | Description & Source |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `kong` | `3.9` | `Apache-2.0` | Open-source API Gateway for edge routing & service security — [GitHub](https://github.com/Kong/kong) |
| 2 | `pgvector/pgvector` | `pg16` | `PostgreSQL` | PostgreSQL 16 with `pgvector` vector similarity search extension — [GitHub](https://github.com/pgvector/pgvector) |
| 3 | `supabase/gotrue` | `v2.158.1` | `MIT` | Open-source JWT / TOTP authentication service — [GitHub](https://github.com/supabase/auth) |
| 4 | `supabase/studio` | `2026.11.30-sha-2135b29` | `Apache-2.0` | Database administration web UI (Supabase Studio) — [GitHub](https://github.com/supabase/supabase) |
| 5 | `zenko/cloudserver` | `latest-7.10.19` | `Apache-2.0` | S3-compatible object storage service — [GitHub](https://github.com/scality/cloudserver) |
| 6 | `python` | `3.11-slim` | `PSF-2.0` | Python 3.11 runtime base image for Backend — [GitHub](https://github.com/python/cpython) |
| 7 | `node` | `22-alpine` / `20-alpine` | `MIT` | Node.js runtime base image for Frontend & Repomix — [GitHub](https://github.com/nodejs/node) |
| 8 | `nginx` | `alpine` | `BSD-2-Clause` | Static web server for serving the built React SPA — [GitHub](https://github.com/nginx/nginx) |

---

## 5. Data, Fonts & Weak-Copyleft License Notices

### 5.1. Open Font & Data Assets
- **`DejaVuSans.ttf` (`backend/app/assets/fonts/DejaVuSans.ttf`):** Licensed under the **DejaVu Fonts License / Bitstream Vera Fonts License** (permissive open font license — permitted for embedding in PDF grade reports and redistribution with copyright notice intact). Source: [DejaVu Fonts](https://dejavu-fonts.github.io/).
- **`@fontsource/*` (`be-vietnam-pro`, `dm-sans`, `jetbrains-mono`, `outfit`, `patrick-hand`, `space-grotesk`) & `katex` fonts:** Licensed under the **SIL Open Font License 1.1 (`OFL-1.1`)**, separate from the `MIT`-licensed source code.
- **`caniuse-lite` (`1.0.30001826`):** Browser compatibility data licensed under **`CC-BY-4.0`** (used at build time only by `autoprefixer`, not bundled at runtime).
- **Database schema and P0/P1 seed:** ADLAS schema and seed code are licensed under **MIT**. The P0/P1 assets follow the per-file licenses and credits in `docx/2-de-tai/6-data-demo/07-manifest/` in the companion Docs repository. The package includes **CC BY 2.5 Canada** Open Data Structures material, **CC BY 4.0** Carpentries lesson material, a **CC BY 3.0** video, and **MIT** sample code.

### 5.2. Unmodified Weak-Copyleft Dependencies (MIT-Compatible)
- **`certifi` (`MPL-2.0`)** & **`orjson` (`MPL-2.0 AND (Apache-2.0 OR MIT)`):** Unmodified Python transitive dependencies; file-level weak copyleft compatible with `MIT` under `MPL-2.0` Section 3.3.
- **`@axe-core/playwright` & `axe-core` (`MPL-2.0`):** Used strictly in `devDependencies` for automated Playwright E2E accessibility testing; excluded from production builds.
- **`jschardet` (`LGPL-2.1+`):** Unmodified transitive dependency of `repomix`, isolated inside the `infra/repomix-service` container and invoked over HTTP JSON.
