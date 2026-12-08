# Shell commands

| Script | Purpose |
| --- | --- |
| `start-1.sh` | Create the virtual environment, install dependencies, start Postgres, and apply migrations |
| `demo.sh` | Start Postgres, API, and the React UI |
| `backend-2.sh` | Run the FastAPI development server on port 8000 |
| `frontend-3.sh` | Run the legacy Streamlit dashboard on port 8501 |
| `process-4.sh` | Send files through the running API using `scripts/process_invoices.py` |
| `start_safe_api.sh` | Run the API without reload |
| `restart_api.sh` | Restart the local API process |
| `setup_queue.sh` | Initialize the pgqueuer database schema |
| `ocr_smoke_test.sh` | Run a small OCR pipeline check |
| `setup.sh` | Legacy setup script; prefer `start-1.sh` for a new checkout |

Run from the repository root, for example `./bin/demo.sh`. See the [project README](../README.md) for the normal setup and development workflow.
