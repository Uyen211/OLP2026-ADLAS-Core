<!--
ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
SPDX-License-Identifier: MIT
@copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
-->

# Third-Party Open-Source Software, Data & Font Notices

All ADLAS source code is copyright by the original authors and released under the **MIT License** (see [LICENSE](../LICENSE)).

This project strictly adheres to **OSI-approved open-source licensing** (zero proprietary, zero ethical-source, and zero AGPL/GPL copyleft conflicts). Below is the complete 5-column inventory of third-party software libraries, infrastructure Docker images, and open data/font assets used across ADLAS.

---

## 1. Backend Libraries (`backend/requirements.txt` — Python)

| STT | Tên thư viện | Phiên bản | Giấy phép (SPDX) | Mô tả & Link gốc |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `asyncpg` | `0.29.0` | `Apache-2.0` | An asyncio PostgreSQL driver — [GitHub](https://github.com/MagicStack/asyncpg) |
| 2 | `bcrypt` | `5.1.0` | `Apache-2.0` | Modern password hashing for your software and servers — [GitHub](https://github.com/pyca/bcrypt/) |
| 3 | `boto3` | `1.44.17` | `Apache-2.0` | The AWS SDK for Python (Boto3) — [GitHub](https://github.com/boto/boto3) |
| 4 | `fastapi` | `0.111.0` | `MIT` | FastAPI framework, high performance, ready for production — [GitHub](https://github.com/tiangolo/fastapi) |
| 5 | `httpx` | `0.27.0` | `BSD-3-Clause` | The next generation HTTP client — [GitHub](https://github.com/encode/httpx) |
| 6 | `openpyxl` | `3.1.5` | `MIT` | A Python library to read/write Excel 2010 xlsx/xlsm files — [Trang chủ](https://foss.heptapod.net/openpyxl/openpyxl) |
| 7 | `pydantic` | `2.7.4` | `MIT` | Data validation using Python type hints — [GitHub](https://github.com/pydantic/pydantic) |
| 8 | `pydantic-settings` | `2.3.4` | `MIT` | Settings management using Pydantic — [GitHub](https://github.com/pydantic/pydantic-settings) |
| 9 | `pypdf` | `7.2.0` | `BSD-3-Clause` | A pure-python PDF library capable of extracting text and splitting/merging PDFs — [GitHub](https://github.com/py-pdf/pypdf) |
| 10 | `pypdfium2` | `5.15.2` | `Apache-2.0 OR BSD-3-Clause` | Python bindings to PDFium for rendering PDF pages to images — [GitHub](https://github.com/pypdfium2-team/pypdfium2) |
| 11 | `pytest` | `8.2.2` | `MIT` | Simple powerful testing with Python — [GitHub](https://github.com/pytest-dev/pytest) |
| 12 | `pytest-asyncio` | `0.23.7` | `Apache-2.0` | Pytest support for asyncio — [GitHub](https://github.com/pytest-dev/pytest-asyncio) |
| 13 | `python-docx` | `1.2.0` | `MIT` | Create, read, and update Microsoft Word `.docx` files — [GitHub](https://github.com/python-openxml/python-docx) |
| 14 | `python-jose` | `3.3.0` | `MIT` | JOSE implementation in Python — [GitHub](https://github.com/mpdavis/python-jose/) |
| 15 | `python-multipart` | `0.0.9` | `Apache-2.0` | A streaming multipart parser for Python — [GitHub](https://github.com/andrew-d/python-multipart) |
| 16 | `python-pptx` | `0.6.23` | `MIT` | Generate and manipulate Open XML PowerPoint (`.pptx`) files — [GitHub](https://github.com/scanny/python-pptx) |
| 17 | `reportlab` | `5.1.3` | `BSD-3-Clause` | The ReportLab Toolkit for programmatic PDF generation — [Trang chủ](https://www.reportlab.com/) |
| 18 | `ruff` | `0.5.0` | `MIT` | An extremely fast Python linter and code formatter — [GitHub](https://github.com/astral-sh/ruff) |
| 19 | `SQLAlchemy` | `2.0.31` | `MIT` | Database Abstraction Library — [Trang chủ](https://www.sqlalchemy.org) |
| 20 | `transitions` | `0.9.1` | `MIT` | Lightweight, object-oriented Python state machine — [GitHub](https://github.com/pytransitions/transitions) |
| 21 | `uvicorn` | `0.30.1` | `BSD-3-Clause` | The lightning-fast ASGI server — [GitHub](https://github.com/encode/uvicorn) |

---

## 2. Frontend Libraries (`frontend/package.json` — React / TypeScript)

### 2.1. Runtime Dependencies

| STT | Tên thư viện | Phiên bản | Giấy phép (SPDX) | Mô tả & Link gốc |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `@fontsource/be-vietnam-pro` | `5.3.0` | `OFL-1.1` | Self-host the Be Vietnam Pro font in a neatly bundled NPM package — [Trang chủ](https://fontsource.org/fonts/be-vietnam-pro) |
| 2 | `@fontsource/dm-sans` | `5.3.0` | `OFL-1.1` | Self-host the DM Sans font in a neatly bundled NPM package — [Trang chủ](https://fontsource.org/fonts/dm-sans) |
| 3 | `@fontsource/jetbrains-mono` | `5.3.0` | `OFL-1.1` | Self-host the JetBrains Mono font in a neatly bundled NPM package — [Trang chủ](https://fontsource.org/fonts/jetbrains-mono) |
| 4 | `@fontsource/outfit` | `5.3.0` | `OFL-1.1` | Self-host the Outfit font in a neatly bundled NPM package — [Trang chủ](https://fontsource.org/fonts/outfit) |
| 5 | `@fontsource/patrick-hand` | `5.3.0` | `OFL-1.1` | Self-host the Patrick Hand font in a neatly bundled NPM package — [Trang chủ](https://fontsource.org/fonts/patrick-hand) |
| 6 | `@fontsource/space-grotesk` | `5.3.0` | `OFL-1.1` | Self-host the Space Grotesk font in a neatly bundled NPM package — [Trang chủ](https://fontsource.org/fonts/space-grotesk) |
| 4 | `@tiptap/extension-table` | `2.27.3` | `MIT` | Table extension for Tiptap — [Trang chủ](https://tiptap.dev) |
| 5 | `@tiptap/extension-table-cell` | `2.27.3` | `MIT` | Table cell extension for Tiptap — [Trang chủ](https://tiptap.dev) |
| 6 | `@tiptap/extension-table-header` | `2.27.3` | `MIT` | Table header extension for Tiptap — [Trang chủ](https://tiptap.dev) |
| 7 | `@tiptap/extension-table-row` | `2.27.3` | `MIT` | Table row extension for Tiptap — [Trang chủ](https://tiptap.dev) |
| 8 | `@tiptap/react` | `2.27.3` | `MIT` | React components for Tiptap — [Trang chủ](https://tiptap.dev) |
| 9 | `@tiptap/starter-kit` | `2.27.3` | `MIT` | Starter kit for Tiptap — [Trang chủ](https://tiptap.dev) |
| 10 | `clsx` | `2.1.1` | `MIT` | Tiny utility for constructing `className` strings conditionally — [GitHub](https://github.com/lukeed/clsx) |
| 11 | `katex` | `0.19.1` | `MIT` | Fast math typesetting for the web (fonts in `dist/fonts/` licensed `OFL-1.1`) — [Trang chủ](https://katex.org) |
| 12 | `lucide-react` | `0.383.0` | `ISC` | Lucide icon library package for React applications — [Trang chủ](https://lucide.dev) |
| 13 | `qrcode.react` | `4.2.0` | `ISC` | React component to generate QR codes — [Trang chủ](https://zpao.github.io/qrcode.react) |
| 14 | `react` | `18.3.1` | `MIT` | JavaScript library for building user interfaces — [Trang chủ](https://react.dev/) |
| 15 | `react-dom` | `18.3.1` | `MIT` | React package for working with the DOM — [Trang chủ](https://react.dev/) |
| 16 | `react-router-dom` | `6.30.6` | `MIT` | Declarative routing for React web applications — [GitHub](https://github.com/remix-run/react-router) |
| 17 | `zustand` | `5.1.0` | `MIT` | State management in React — [GitHub](https://github.com/pmndrs/zustand) |

### 2.2. DevDependencies (Build, Typecheck, Test)

| STT | Tên thư viện | Phiên bản | Giấy phép (SPDX) | Mô tả & Link gốc |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `@axe-core/playwright` | `4.14.1` | `MPL-2.0` | Accessibility testing integration for Playwright (dev/test only) — [GitHub](https://github.com/dequelabs/axe-core-npm) |
| 2 | `@playwright/test` | `1.65.1` | `Apache-2.0` | End-to-end browser testing framework — [Trang chủ](https://playwright.dev) |
| 3 | `@testing-library/jest-dom` | `6.9.1` | `MIT` | Custom DOM matchers for tests — [GitHub](https://github.com/testing-library/jest-dom) |
| 4 | `@testing-library/react` | `15.0.7` | `MIT` | React DOM testing utilities — [GitHub](https://github.com/testing-library/react-testing-library) |
| 5 | `@types/katex` | `0.16.8` | `MIT` | TypeScript definitions for KaTeX — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 6 | `@types/node` | `20.19.43` | `MIT` | TypeScript definitions for Node.js — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 7 | `@types/react` | `18.3.31` | `MIT` | TypeScript definitions for React — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 8 | `@types/react-dom` | `18.3.7` | `MIT` | TypeScript definitions for ReactDOM — [GitHub](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| 9 | `@vitejs/plugin-react` | `4.7.0` | `MIT` | Official Vite plugin for React — [GitHub](https://github.com/vitejs/vite-plugin-react) |
| 10 | `autoprefixer` | `10.7.0` | `MIT` | PostCSS plugin to parse CSS and add vendor prefixes — [GitHub](https://github.com/postcss/autoprefixer) |
| 11 | `jsdom` | `24.1.3` | `MIT` | JavaScript implementation of web standards for testing — [GitHub](https://github.com/jsdom/jsdom) |
| 12 | `postcss` | `8.5.33` | `MIT` | Tool for transforming styles with JS plugins — [Trang chủ](https://postcss.org/) |
| 13 | `tailwindcss` | `3.4.19` | `MIT` | Utility-first CSS framework — [Trang chủ](https://tailwindcss.com) |
| 14 | `typescript` | `5.9.3` | `Apache-2.0` | Typed superset of JavaScript — [Trang chủ](https://www.typescriptlang.org/) |
| 15 | `vite` | `5.4.21` | `MIT` | Native-ESM powered web dev build tool — [Trang chủ](https://vite.dev) |
| 16 | `vitest` | `1.6.1` | `MIT` | Unit testing framework powered by Vite — [GitHub](https://github.com/vitest-dev/vitest) |

---

## 3. Infra Microservice (`infra/repomix-service/package.json`)

| STT | Tên thư viện | Phiên bản | Giấy phép (SPDX) | Mô tả & Link gốc |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `express` | `4.22.3` | `MIT` | Fast, minimalist web framework for Node.js — [Trang chủ](https://expressjs.com/) |
| 2 | `repomix` | `0.2.43` | `MIT` | Repository packer for AI ingestion — [GitHub](https://github.com/yamadashy/repomix) |

---

## 4. Hạ tầng Docker Images (`docker-compose.yml` & `Dockerfile`)

| STT | Tên Image | Phiên bản | Giấy phép (SPDX) | Mô tả & Link gốc |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `kong` | `3.9` | `Apache-2.0` | API Gateway mã nguồn mở điều phối định tuyến & bảo mật dịch vụ — [GitHub](https://github.com/Kong/kong) |
| 2 | `pgvector/pgvector` | `pg16` | `PostgreSQL` | PostgreSQL 16 tích hợp phần mở rộng tìm kiếm vector `pgvector` — [GitHub](https://github.com/pgvector/pgvector) |
| 3 | `supabase/gotrue` | `v2.158.1` | `MIT` | Dịch vụ xác thực người dùng JWT / TOTP mã nguồn mở — [GitHub](https://github.com/supabase/auth) |
| 4 | `supabase/studio` | `2026.11.30-sha-2135b29` | `Apache-2.0` | Giao diện quản trị cơ sở dữ liệu Supabase Studio — [GitHub](https://github.com/supabase/supabase) |
| 5 | `zenko/cloudserver` | `latest-7.10.19` | `Apache-2.0` | Dịch vụ lưu trữ đối tượng tương thích S3 (thay thế hoàn toàn MinIO AGPL) — [GitHub](https://github.com/scality/cloudserver) |
| 6 | `python` | `3.11-slim` | `PSF-2.0` | Base image runtime Python 3.11 cho Backend — [GitHub](https://github.com/python/cpython) |
| 7 | `node` | `22-alpine` / `20-alpine` | `MIT` | Base image runtime Node.js cho Frontend & Repomix — [GitHub](https://github.com/nodejs/node) |
| 8 | `nginx` | `alpine` | `BSD-2-Clause` | Web server tĩnh phục vụ bản build React SPA cho Frontend — [GitHub](https://github.com/nginx/nginx) |

---

## 5. Giấy phép Dữ liệu, Phông chữ & Lưu ý Weak Copyleft (Nhóm VÀNG)

### 5.1. Tài nguyên Phông chữ & Dữ liệu Mở (Non-Software Assets)
- **`DejaVuSans.ttf` (`backend/app/assets/fonts/DejaVuSans.ttf`):** Phát hành theo **DejaVu Fonts License / Bitstream Vera Fonts License** (permissive open font license — miễn phí nhúng vào PDF bảng điểm và phân phối lại khi giữ nguyên thông báo bản quyền font, không bán riêng lẻ). Nguồn: [DejaVu Fonts](https://dejavu-fonts.github.io/).
- **`@fontsource/*` (`dm-sans`, `jetbrains-mono`, `outfit`) & `katex` fonts:** Phát hành theo **SIL Open Font License 1.1 (`OFL-1.1`)** — tách bạch khỏi mã nguồn `MIT`.
- **`caniuse-lite` (`1.0.30001826`):** Dữ liệu tương thích trình duyệt phát hành theo **`CC-BY-4.0`** (chỉ dùng lúc `vite build`, không đóng gói vào runtime bundle).
- **Dữ liệu khởi tạo & Hạt giống (`infra/database/init-scripts/*.sql`, `migrations/*.sql`):** Mã nguồn DDL thuộc **`MIT`**, dữ liệu mẫu/học liệu thuộc **`CC-BY-4.0`**.

### 5.2. Thư viện Weak Copyleft Tương thích `MIT` (Dùng nguyên bản, không chỉnh sửa)
- **`certifi` (`MPL-2.0`)** & **`orjson` (`MPL-2.0 AND (Apache-2.0 OR MIT)`):** Gói bắc cầu Python dùng nguyên bản không chỉnh sửa; hợp lệ khi kết hợp trong dự án `MIT` theo `MPL-2.0` Mục 3.3.
- **`@axe-core/playwright` & `axe-core` (`MPL-2.0`):** Chỉ dùng trong `devDependencies` để kiểm thử tự động Playwright E2E.
- **`jschardet` (`LGPL-2.1+`):** Gói bắc cầu của `repomix`, chạy cô lập trong container `infra/repomix-service` và giao tiếp qua HTTP JSON.
