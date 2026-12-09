# Duplicate Processing and Retry Behavior

## Content identity

The ingestion pipeline calculates a SHA-256 hash from the file bytes. Identical content has one identity even when it appears at different paths or has different filenames. The full-data importer also collapses same-hash files before calling the API.

## Default processing behavior

- A matching invoice with `completed` status and non-empty source OCR text is returned as-is. No new invoice, extraction, validation, or vector rows are created.
- A matching invoice that failed, was interrupted, or completed without source OCR text is retried using the existing invoice ID. Existing extracted data, validation results, and vector data are cleared before the retry so stale derived rows do not accumulate.
- If OCR produces no source text, structured extraction is rejected and the invoice is recorded as failed. This prevents an LLM response unsupported by document text from being accepted as a completed invoice.
- Each retry updates the same invoice record and replaces its source vector when text changes.

## Explicit force reprocessing

`force_reprocess=true` intentionally creates a new invoice version and retains the previous result for comparison. Use this only when a new processing run should be preserved as a separate version; it is not the full-data importer's default behavior.

```json
{
  "file_path": "invoice-1.png",
  "force_reprocess": true
}
```

## Vector index behavior

`invoice_embeddings` has one row per invoice ID. Its embedding is generated only from the source filename and OCR text, never from LLM-extracted fields. Re-running `scripts/reindex_invoice_vectors.py` is safe: matching source text and model rows are left unchanged, while missing or stale embeddings are inserted or updated.

## Full-data import

`scripts/process_data_resources.py` scans supported PDF, spreadsheet, CSV, and image formats under `data/`, groups identical bytes by SHA-256, and calls the running API sequentially. Encrypted copies, reference annotations, hidden files, and unsupported formats are excluded with a reason. The importer writes `output/data_resource_import_report.json`, including import outcomes and database integrity checks.

```bash
venv/bin/python scripts/process_data_resources.py --dry-run
venv/bin/python scripts/process_data_resources.py
venv/bin/python scripts/reindex_invoice_vectors.py
```

The importer classifies OCR text as `china_zh` or `canada_en` using Chinese-character share. This selects a language profile only; it does not identify legal jurisdiction, currency, or tax rules. Validation warnings and failures remain visible for human review. Processing success is not a field-accuracy claim; accuracy requires a manually verified reference set.
