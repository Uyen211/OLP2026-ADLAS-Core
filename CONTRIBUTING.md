# Contributing to ADLAS

Thank you for your interest in contributing to ADLAS. We welcome contributions from the community to help improve this interactive learning and competency assessment platform.

## Before You Start

Looking for something to work on? Check out our [good first issues](https://github.com/Uyen211/OLP2026-ADLAS-Core/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) to get started.

Before submitting a PR, please create an issue to discuss the changes you want to make.

## Bug Reports

When submitting a bug report, please include:

- A clear and descriptive title
- Detailed description of the bug with error messages
- Steps to reproduce the issue
- Expected vs actual behavior
- Logs (check PostgreSQL, Kong Gateway, or backend Uvicorn console output)
- Screenshots or recordings if applicable
- System information (OS, Python version, Node.js/pnpm version, Docker version)

## Feature Requests

When proposing a new feature, please include:

- A clear and descriptive title
- Detailed description of the feature
- Use case explaining why this feature is valuable
- Any relevant context or examples

## Pull Request Process

1. Fork the repository
2. Create an issue to discuss your proposed changes
3. Create a new branch from `develop` (or `main` for hotfixes)
4. Make your changes following our coding standards and 10-line SPDX header requirements
5. Add unit or integration tests for your changes
6. Ensure all tests, linting, and `python scripts/verify_copyright_headers.py` pass
7. Link the issue in your PR description using `fixes #<issue_number>`
8. Submit your pull request for peer review

## Development Setup

### Backend

```bash
cd backend
python -m venv .venv
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

### Frontend

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm run dev
```

### Prerequisites

- Python 3.11 or later
- PostgreSQL 16 with `pgvector` extension
- Node.js 20.x or later and `pnpm` 9.x+

See [README.md](README.md) for detailed local and Docker setup instructions.

## Coding Standards

### Python Backend

- Follow PEP 8 and `ruff` formatting rules
- Use meaningful names for modules, classes, and functions
- Use `async`/`await` with SQLAlchemy 2.0 for database operations
- Handle exceptions via domain exception handlers in `app/core/exceptions.py`
- Avoid committing secrets, credentials, or temporary files

### TypeScript/React Frontend

- Use functional components with hooks
- Keep components modular and strictly typed with TypeScript
- Follow ESLint/TypeScript checks (`pnpm --dir frontend lint`)
- Use self-hosted `@fontsource/*` packages instead of external font CDNs

### File Headers and Open-Source Compliance

Every newly created source, SQL, or infrastructure file (`.py`, `.ts`, `.tsx`, `.js`, `.mjs`, `.css`, `.sql`, `.sh`, `Dockerfile`, `Makefile`) must include the standardized 10-line copyright and SPDX license header at the top:

```python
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
```

## Commit Message Format

We follow the Conventional Commits specification:

```text
<type>(<scope>): <subject>

Examples:
feat(exam): implement monotonic sequence verification for autosave
fix(ui): correct heatmap rendering on mobile
docs(readme): update installation steps
refactor(service): optimize data processing
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `chore`

Scopes: `identity`, `course`, `learning`, `assessment`, `exam`, `gradebook`, `analytics`, `gateway`, `db`, `spdx`

## Testing

Before submitting a PR, ensure all checks pass:

```bash
# SPDX & UTF-8 compliance
python scripts/verify_copyright_headers.py
python scripts/verify_utf8_no_mojibake.py

# Backend unit tests
pytest tests/unit/

# Frontend lint & tests
pnpm --dir frontend lint
pnpm --dir frontend test
```

## Getting Help

If you need assistance:
- Open an issue with your question
- Check existing documentation in [README.md](README.md)
- Contact the maintainers

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
