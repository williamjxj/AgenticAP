"""Idempotent source-grounded invoice embedding storage."""

from __future__ import annotations

import asyncio
import hashlib
import threading
from functools import lru_cache
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from core.logging import get_logger

logger = get_logger(__name__)
_model_lock = threading.Lock()


@lru_cache(maxsize=2)
def get_embedding_model(model_name: str) -> Any:
    """Load one shared embedding model for both indexing and retrieval."""
    from sentence_transformers import SentenceTransformer

    logger.info("Loading shared invoice embedding model", model=model_name)
    return SentenceTransformer(model_name)


def _encode_source_text(source_text: str, model_name: str) -> list[float]:
    with _model_lock:
        model = get_embedding_model(model_name)
        embedding = model.encode(
            source_text,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
    return embedding.astype("float32").tolist()


def invoice_source_text(file_name: str, raw_ocr_text: str | None) -> str:
    """Build searchable text only from the file name and OCR source text.

    LLM-extracted fields are intentionally excluded so model guesses do not
    become the evidence used for vector retrieval.
    """
    source = (raw_ocr_text or "").strip()
    if not source:
        return ""
    return f"Source file: {file_name}\nOCR text from source document:\n{source[:12000]}"


async def upsert_invoice_embedding(
    session: AsyncSession,
    *,
    invoice_id: str,
    file_name: str,
    raw_ocr_text: str | None,
) -> bool:
    """Insert/update one embedding, returning False for empty or unchanged text."""
    source_text = invoice_source_text(file_name, raw_ocr_text)
    if not source_text:
        logger.warning("Skipping invoice vector index: no OCR source text", invoice_id=invoice_id)
        return False

    model_name = settings.EMBED_MODEL
    content_hash = hashlib.sha256(source_text.encode("utf-8")).hexdigest()
    current = await session.execute(
        text(
            """SELECT content_hash, model_name FROM invoice_embeddings
               WHERE invoice_id = :invoice_id"""
        ),
        {"invoice_id": invoice_id},
    )
    existing = current.one_or_none()
    if existing and existing.content_hash == content_hash and existing.model_name == model_name:
        return False

    embedding = await asyncio.to_thread(_encode_source_text, source_text, model_name)
    vector_text = "[" + ",".join(f"{value:.8f}" for value in embedding) + "]"
    await session.execute(
        text(
            """INSERT INTO invoice_embeddings
                   (invoice_id, embedding, content_hash, model_name, updated_at)
               VALUES (:invoice_id, CAST(:embedding AS vector), :content_hash, :model_name, now())
               ON CONFLICT (invoice_id) DO UPDATE SET
                   embedding = EXCLUDED.embedding,
                   content_hash = EXCLUDED.content_hash,
                   model_name = EXCLUDED.model_name,
                   updated_at = now()"""
        ),
        {
            "invoice_id": invoice_id,
            "embedding": vector_text,
            "content_hash": content_hash,
            "model_name": model_name,
        },
    )
    return True
