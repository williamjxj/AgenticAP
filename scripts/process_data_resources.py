#!/usr/bin/env python3
"""Idempotently process supported invoice documents under data/ through the API."""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import create_async_engine

from core.config import settings
from core.models import ExtractedData, Invoice

ROOT = Path(__file__).resolve().parents[1]
DATA_ROOT = ROOT / "data"
REPORT_PATH = ROOT / "output" / "data_resource_import_report.json"
SUPPORTED = {".pdf", ".xlsx", ".xls", ".csv", ".jpg", ".jpeg", ".png", ".webp", ".avif"}
NON_DOCUMENTS = {
    "hf_temp/samples.json": "Reference annotations, not an invoice file.",
    "hf_datasets/hyperbots/test.jsonl": "OCR text and labels, not source document files.",
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


async def existing_invoices() -> dict[str, dict[str, Any]]:
    if not settings.DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured")
    engine = create_async_engine(settings.DATABASE_URL)
    try:
        async with engine.connect() as connection:
            rows = (await connection.execute(
                select(
                    Invoice.file_hash,
                    Invoice.id,
                    Invoice.file_name,
                    Invoice.processing_status,
                    ExtractedData.raw_text,
                )
                .outerjoin(ExtractedData, ExtractedData.invoice_id == Invoice.id)
            )).all()
        return {
            row.file_hash: {
                "invoice_id": str(row.id),
                "file_name": row.file_name,
                "status": str(getattr(row.processing_status, "value", row.processing_status)),
                "source_text_present": bool((row.raw_text or "").strip()),
            }
            for row in rows
        }
    finally:
        await engine.dispose()


async def database_counts() -> dict[str, int]:
    engine = create_async_engine(settings.DATABASE_URL)
    try:
        async with engine.connect() as connection:
            total = await connection.scalar(select(func.count()).select_from(Invoice))
            unique_hashes = await connection.scalar(select(func.count(func.distinct(Invoice.file_hash))))
        return {"total_invoice_rows": int(total or 0), "unique_file_hashes": int(unique_hashes or 0)}
    finally:
        await engine.dispose()


async def database_integrity() -> dict[str, Any]:
    engine = create_async_engine(settings.DATABASE_URL)
    try:
        async with engine.connect() as connection:
            counts = (
                await connection.execute(
                    text(
                        """SELECT count(*) AS total,
                                  count(DISTINCT file_hash) AS unique_hashes,
                                  count(*) FILTER (WHERE processing_status = 'completed') AS completed,
                                  count(*) FILTER (WHERE processing_status = 'failed') AS failed
                           FROM invoices"""
                    )
                )
            ).one()
            content = (
                await connection.execute(
                    text(
                        """SELECT count(*) AS extracted,
                                  count(*) FILTER (WHERE ed.raw_text IS NULL OR btrim(ed.raw_text) = '') AS no_source_text,
                                  count(*) FILTER (WHERE v.invoice_id IS NOT NULL) AS vectors,
                                  count(*) FILTER (
                                      WHERE i.processing_status = 'completed'
                                        AND ed.raw_text IS NOT NULL AND btrim(ed.raw_text) <> ''
                                        AND v.invoice_id IS NULL
                                  ) AS completed_missing_vectors
                           FROM invoices i
                           LEFT JOIN extracted_data ed ON ed.invoice_id = i.id
                           LEFT JOIN invoice_embeddings v ON v.invoice_id = i.id"""
                    )
                )
            ).one()
            quality = (
                await connection.execute(
                    text(
                        """WITH per_invoice AS (
                               SELECT i.id,
                                      coalesce(bool_or(v.status = 'failed'), false) AS has_failed_check,
                                      coalesce(bool_or(v.status = 'warning'), false) AS has_warning,
                                      (e.vendor_name IS NULL OR e.invoice_number IS NULL
                                       OR e.invoice_date IS NULL OR e.total_amount IS NULL
                                       OR e.currency IS NULL) AS missing_key_fields,
                                      e.extraction_confidence IS NULL AS confidence_missing
                               FROM invoices i
                               LEFT JOIN validation_results v ON v.invoice_id = i.id
                               LEFT JOIN extracted_data e ON e.invoice_id = i.id
                               GROUP BY i.id, e.vendor_name, e.invoice_number, e.invoice_date,
                                        e.total_amount, e.currency, e.extraction_confidence
                           )
                           SELECT count(*) FILTER (WHERE has_failed_check) AS invoices_with_failed_checks,
                                  count(*) FILTER (WHERE has_warning) AS invoices_with_warnings,
                                  count(*) FILTER (WHERE missing_key_fields) AS invoices_missing_key_fields,
                                  count(*) FILTER (WHERE confidence_missing) AS invoices_without_confidence,
                                  count(*) FILTER (WHERE has_failed_check OR has_warning
                                      OR missing_key_fields OR confidence_missing) AS conservative_review_candidates
                           FROM per_invoice"""
                    )
                )
            ).one()
            duplicate_groups = await connection.scalar(
                text(
                    """SELECT count(*) FROM (
                           SELECT file_hash FROM invoices GROUP BY file_hash HAVING count(*) > 1
                       ) duplicate_hashes"""
                )
            )
            categories = (
                await connection.execute(
                    text("SELECT category, count(*) AS count FROM invoices GROUP BY category ORDER BY category")
                )
            ).all()
        return {
            "invoice_rows": counts.total,
            "unique_file_hashes": counts.unique_hashes,
            "completed": counts.completed,
            "failed": counts.failed,
            "extracted_data_rows": content.extracted,
            "invoices_without_source_ocr_text": content.no_source_text,
            "vector_rows": content.vectors,
            "completed_with_missing_vectors": content.completed_missing_vectors,
            "duplicate_hash_groups": duplicate_groups,
            "category_counts": {row.category or "unclassified": row.count for row in categories},
            "quality_flags": {
                "invoices_with_failed_checks": quality.invoices_with_failed_checks,
                "invoices_with_warnings": quality.invoices_with_warnings,
                "invoices_missing_key_fields": quality.invoices_missing_key_fields,
                "invoices_without_extraction_confidence": quality.invoices_without_confidence,
                "conservative_manual_review_candidates": quality.conservative_review_candidates,
            },
        }
    finally:
        await engine.dispose()


def discover_documents() -> tuple[list[Path], dict[str, str], list[dict[str, str]]]:
    candidates: list[Path] = []
    excluded: list[dict[str, str]] = []
    for path in sorted(DATA_ROOT.rglob("*")):
        if not path.is_file():
            continue
        relative = path.relative_to(DATA_ROOT).as_posix()
        if relative.startswith("encrypted/") or path.suffix.lower() == ".encrypted":
            excluded.append({"path": relative, "reason": "Encrypted storage copy; original source is processed instead."})
        elif relative in NON_DOCUMENTS:
            excluded.append({"path": relative, "reason": NON_DOCUMENTS[relative]})
        elif path.name.startswith("."):
            excluded.append({"path": relative, "reason": "Hidden filesystem metadata."})
        elif path.suffix.lower() in SUPPORTED:
            candidates.append(path)
        else:
            excluded.append({"path": relative, "reason": f"Unsupported document/metadata format: {path.suffix or '(no extension)'}"})

    hashes: dict[str, list[Path]] = defaultdict(list)
    for path in candidates:
        hashes[sha256(path)].append(path)
    unique = [paths[0] for paths in hashes.values()]
    duplicates = {
        digest: [path.relative_to(DATA_ROOT).as_posix() for path in paths[1:]]
        for digest, paths in hashes.items() if len(paths) > 1
    }
    return sorted(unique), duplicates, excluded


async def process(args: argparse.Namespace) -> int:
    documents, duplicate_paths, excluded = discover_documents()
    known = await existing_invoices()
    pending: list[tuple[Path, str]] = []
    skipped: list[dict[str, str]] = []
    for path in documents:
        digest = sha256(path)
        if (
            digest in known
            and known[digest]["status"] == "completed"
            and known[digest]["source_text_present"]
        ):
            skipped.append({"path": path.relative_to(DATA_ROOT).as_posix(), **known[digest]})
        else:
            pending.append((path, digest))

    print(f"Files discovered: {sum(1 for path in DATA_ROOT.rglob('*') if path.is_file())}")
    print(f"Supported unique invoice documents: {len(documents)}")
    print(f"Duplicate source files collapsed by SHA-256: {sum(map(len, duplicate_paths.values()))}")
    print(f"Already completed in database: {len(skipped)}")
    print(f"To process: {len(pending)}")
    print(f"Excluded non-source/unsupported files: {len(excluded)}")
    if args.dry_run:
        for path, _ in pending:
            print("WOULD PROCESS", path.relative_to(DATA_ROOT).as_posix())
        report = {
            "created_at": datetime.now(UTC).isoformat(),
            "mode": "dry_run",
            "unique_document_count": len(documents),
            "duplicate_paths": duplicate_paths,
            "already_completed": skipped,
            "excluded": excluded,
        }
        REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
        REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
        print(f"Dry-run report: {REPORT_PATH.relative_to(ROOT)}")
        return 0

    base_url = args.api_url.rstrip("/")
    results: list[dict[str, Any]] = []
    async with httpx.AsyncClient(timeout=httpx.Timeout(900.0)) as client:
        for index, (path, digest) in enumerate(pending, start=1):
            relative = path.relative_to(DATA_ROOT).as_posix()
            group = path.parent.name if path.parent != DATA_ROOT else None
            print(f"[{index}/{len(pending)}] Processing {relative}", flush=True)
            try:
                response = await client.post(
                    f"{base_url}/api/v1/invoices/process",
                    json={"file_path": relative, "category": None, "group": group},
                )
                response.raise_for_status()
                payload = response.json()
                item = payload.get("data", {})
                results.append({
                    "path": relative,
                    "sha256": digest,
                    "invoice_id": item.get("invoice_id"),
                    "status": item.get("status", "unknown"),
                    "error": None,
                })
                print(f"  {item.get('status', 'unknown')} · {item.get('invoice_id', 'no id')}", flush=True)
            except Exception as error:
                detail = error.response.text[:1000] if isinstance(error, httpx.HTTPStatusError) else str(error)
                results.append({"path": relative, "sha256": digest, "status": "error", "error": detail})
                print(f"  ERROR · {detail}", flush=True)

    counts_after = await database_counts()
    integrity = await database_integrity()
    counts = Counter(result["status"] for result in results)
    report = {
        "created_at": datetime.now(UTC).isoformat(),
        "mode": "processed",
        "api_url": base_url,
        "supported_unique_document_count": len(documents),
        "duplicate_paths": duplicate_paths,
        "already_completed": skipped,
        "excluded": excluded,
        "results": results,
        "result_counts": dict(counts),
        **counts_after,
        "integrity_audit": integrity,
    }
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    print(f"Results: {dict(counts)}")
    print(f"Import report: {REPORT_PATH.relative_to(ROOT)}")
    return 1 if any(result["status"] not in {"completed", "success"} for result in results) else 0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default=f"http://127.0.0.1:{os.getenv('API_PORT', settings.API_PORT)}")
    parser.add_argument("--dry-run", action="store_true", help="Inventory and report without processing")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(process(args)))


if __name__ == "__main__":
    main()
