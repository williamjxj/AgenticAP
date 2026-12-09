#!/usr/bin/env python3
"""Backfill or refresh source-text embeddings for completed invoices."""

from __future__ import annotations

import asyncio

from sqlalchemy import select

from core.config import settings
from core.database import close_db, get_session_factory, init_db
from core.logging import get_logger
from core.models import ExtractedData, Invoice, ProcessingStatus
from core.vector_index import upsert_invoice_embedding

logger = get_logger(__name__)


async def main() -> int:
    if not settings.DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured")
    await init_db(settings.DATABASE_URL)
    indexed = unchanged = skipped = errors = 0
    try:
        session_factory = get_session_factory()
        async with session_factory() as session:
            result = await session.execute(
                select(Invoice.id, Invoice.file_name, ExtractedData.raw_text)
                .join(ExtractedData, ExtractedData.invoice_id == Invoice.id, isouter=True)
                .where(Invoice.processing_status == ProcessingStatus.COMPLETED)
                .order_by(Invoice.created_at)
            )
            rows = result.all()
            for row in rows:
                try:
                    changed = await upsert_invoice_embedding(
                        session,
                        invoice_id=str(row.id),
                        file_name=row.file_name,
                        raw_ocr_text=row.raw_text,
                    )
                    if changed:
                        indexed += 1
                    elif row.raw_text:
                        unchanged += 1
                    else:
                        skipped += 1
                    await session.commit()
                except Exception as error:
                    errors += 1
                    await session.rollback()
                    logger.error("Invoice vector indexing failed", invoice_id=str(row.id), error=str(error))
        print(
            f"completed={len(rows)} indexed={indexed} unchanged={unchanged} "
            f"no_source_text={skipped} errors={errors} model={settings.EMBED_MODEL}"
        )
        return 1 if errors else 0
    finally:
        await close_db()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
