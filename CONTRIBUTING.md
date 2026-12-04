# Contributing to Astryx KG Research & Multi-Agent Studio

Thank you for contributing! This project is structured as a clean two-package monorepo (`backend/` + `frontend/`).

## Local Development

1. Follow the setup steps in [README.md](./README.md) or run `./start_dev.sh`.
2. Backend checks (Python 3.9+):
   ```bash
   cd backend
   source .venv/bin/activate
   ruff check app tests
   pytest -v
   ```
3. Frontend checks (Node 20+):
   ```bash
   cd frontend
   npx tsc --noEmit
   npm run build
   ```

## Pull Request Guidelines

- Keep `backend/app/` compatible with Python 3.9+ (`typing.Optional`, `typing.List`, `typing.Dict`).
- Never commit `.env`, OAuth tokens, or client secret JSON files.
- Add unit tests in `backend/tests/` for any new academic connector, KG edge/node rule, or LLM router fallback path.
