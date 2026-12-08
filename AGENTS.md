# AGENTS.md

AI-native accounts payable platform: ingests invoices (PDF / Excel / images), extracts fields with an LLM, validates, stores in Postgres, then serves a FastAPI app + Streamlit dashboard + optional Next.js UI.

Python 3.12, FastAPI, async SQLAlchemy 2, Pydantic v2, Alembic, LlamaIndex, PaddleOCR, pgvector.

## Commands

Do not use the old names `bin/api.sh`, `bin/dashboard.sh`, or `bin/process_invoices.sh`; those files do not exist. The current scripts are:

| Task | Command |
| :--- | :--- |
| Full setup | `./bin/start-1.sh` — deactivates conda, creates `venv`, `pip install -e ".[dev]"`, `docker-compose up -d`, `alembic upgrade head` |
| API (port 8000) | `./bin/backend-2.sh` — `uvicorn interface.api.main:app --reload` |
| Streamlit (port 8501) | `./bin/frontend-3.sh` — `streamlit run interface/dashboard/app.py` |
| Batch process | `./bin/process-4.sh` — `python scripts/process_invoices.py --recursive` |
| Everything + browser | `./bin/demo.sh` |
| Postgres only | `docker-compose up -d` |
| Background-job schema | `./bin/setup_queue.sh` — installs/verifies the pgqueuer schema |

`./bin/setup.sh` is the older setup path: it copies `.env.example`, **which does not exist** in this repo, and it does not run migrations (only prints them as next steps).

## Verification

Config lives in `pytest.ini`, not `pyproject.toml` — `pytest.ini` wins and adds `--strict-markers`, `asyncio_mode = auto` (no `@pytest.mark.asyncio` needed).

```bash
ruff check path/to/changed_file.py   # line-length 100, E501 ignored
ruff format path/to/changed_file.py  # double quotes
mypy .

python -m pytest tests/unit -q                              # prefer this scope
python -m pytest tests/unit/test_validator.py -q            # one file
python -m pytest tests/unit/test_validator.py::test_name -q # one test
```

- Full `tests/` includes integration/contract suites that need live services; `tests/unit` is the fast loop.
- `tests/conftest.py` connects to `TEST_DATABASE_URL` (falls back to `DATABASE_URL`) and runs `Base.metadata.create_all` — a running Postgres is required, and it writes to the **real** database if `TEST_DATABASE_URL` is unset.
- `tests/unit/test_health.py` asserts `status == "healthy"`, so it fails with any Postgres outage. Expect that failure when Docker is down.
- **Baseline on `main` with Postgres down: `14 failed, 115 passed, 4 skipped` in ~18s.** Do not treat these 14 as your regression — confirm against a clean checkout before "fixing" them.
- **`ruff check .` is not clean on `main` (~1161 findings, mostly `W293` blank-line whitespace).** Never run `ruff check . --fix` or `ruff format .` repo-wide — it rewrites ~1000 lines of unrelated files. Scope linting to the files you touched.
- No CI runs the tests; `.github/workflows/opencode.yml` is only a `/oc` comment trigger.

## Where changes go

- `ingestion/orchestrator.py::process_invoice_file` is the **single** end-to-end pipeline: hash → duplicate check → type router → format processor → `brain/extractor.py` → `brain/validator.py` → DB. Add new formats or stages here, not in the API routes.
- `scripts/process_invoices.py` is an **HTTP client** for the running API (`POST /api/v1/invoices/process`). It does nothing useful without `./bin/backend-2.sh` up.
- LLM provider is *implicit*, resolved in `brain/extractor.py::_resolve_llm_provider`: a `LLM_MODEL` containing `gemini` wins, else `DEEPSEEK_API_KEY`, else `OPENAI_API_KEY`. There is no explicit provider setting.
- OCR providers are registered in `core/ocr/providers.py` (`_PROVIDERS`); only `paddleocr` is implemented and everything else reports `unavailable`.
- The Streamlit dashboard queries Postgres **directly** via its own engine in `interface/dashboard/queries/` — it bypasses the API, so DB migrations affect it independently of API changes.
- Adding a Python package requires editing `[tool.setuptools] packages` in `pyproject.toml` (it is an explicit list, not auto-discovery).
- Alembic: `alembic/env.py` strips `+asyncpg` before handing the URL to Alembic, and requires new models to be imported there to appear in autogenerate.

## Gotchas

- `core/config.py` creates a module-level `settings` singleton with `extra="ignore"` — a typo'd env var is silently dropped, not an error.
- `.env` is gitignored but required; `ENCRYPTION_KEY` and `DATABASE_URL` are the ones that break startup when missing.
- `input/` is a symlink to `data/`. Paths passed to the API are relative to `data/` (`{"file_path": "jimeng/invoice-1.png"}`).
- `data/` and `output/` are gitignored — never assume fixtures are committed.
- `ingestion/image_processor.py` sets `DISABLE_MODEL_SOURCE_CHECK` before loading HuggingFace models; needed for offline/cached model loads.

## Frontend (`frontend/`)

Read `frontend/AGENTS.md` first — Next.js 16 + React 19 differ from older training data; consult `node_modules/next/dist/docs/` before writing code.

```bash
cd frontend
npm run dev      # needs NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
npm run lint     # eslint, no --fix
npm test         # vitest
npm run test:e2e # playwright
```

`NEXT_PUBLIC_API_URL` must include the `/api/v1` prefix (see `frontend/.env.local.example`). Frontend has no DB access.

## Docs and specs

`docs/README.md` is the documentation index. `specs/` holds per-feature design plans and is gitignored; `.specify/` holds the spec-kit templates and scripts that generate them. `.cursor/`, `.antigravity/`, and `specs/` are tooling/planning only — not runtime code.
