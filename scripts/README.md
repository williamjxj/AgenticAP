# Python utilities

Run scripts from the repository root with the project virtual environment active. The invoice batch processor is an HTTP client and needs the API running first (`./bin/backend-2.sh` or `./bin/demo.sh`).

## Processing

| Script | Purpose |
| --- | --- |
| `process_invoices.py` | Submit files under `data/` to the API; supports recursive batches and background processing |
| `process_data_resources.py` | Inventory, content-deduplicate, process, and audit every supported source file under `data/`; use `--dry-run` to inspect first |
| `reindex_invoice_vectors.py` | Idempotently backfill source OCR embeddings for completed invoices |
| `process_hf_voxel51.py` | Process the local Voxel51 sample set |
| `process_hf_mychen76.py` | Process the local MyChen76 sample set |
| `process_hf_gokulraja.py` | Process the local GokulRaja sample set |
| `evaluate_local_language_samples.py` | Evaluate available local Chinese and English invoice samples |

Check each script's current options with `python scripts/<script>.py --help` where supported.

## Inspection and diagnostics

| Script | Purpose |
| --- | --- |
| `inspect_invoice.py` | Inspect an invoice record and its processing results |
| `debug_chatbot.py` | Exercise invoice chat/retrieval locally |
| `debug_ocr.py` | Diagnose OCR for a local document |
| `test_db_connection.py` | Check database connectivity |
| `verify_db.py` | Inspect database schema and integrity |

## Maintenance

| Script | Purpose |
| --- | --- |
| `cleanup_data.py` | Remove selected database or file data; review `--help` and use `--dry-run` before deletion |
| `fix_hf_confidences.py` | Update confidence values for imported Hugging Face samples |

Shell entry points are documented in [`bin/README.md`](../bin/README.md). Data directories are local and gitignored; avoid running cleanup against a database or sample set you need to preserve.
