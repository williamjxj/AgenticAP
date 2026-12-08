"""Invoice market/language filtering integration coverage."""

import pytest

from core.models import Invoice, ProcessingStatus


@pytest.mark.asyncio
async def test_market_category_filter_separates_invoice_queues(client_with_db, session):
    session.add(
        Invoice(
            storage_path="pilot/china-invoice.pdf",
            file_name="china-invoice.pdf",
            category="china_zh",
            file_hash="a" * 64,
            file_size=1,
            file_type="pdf",
            processing_status=ProcessingStatus.PENDING.value,
        )
    )
    china_response = await client_with_db.get("/api/v1/invoices?category=china_zh")
    canada_response = await client_with_db.get("/api/v1/invoices?category=canada_en")
    china_export = await client_with_db.get("/api/v1/invoices/export/csv?category=china_zh")

    assert china_response.status_code == 200
    assert china_response.json()["pagination"]["total_items"] == 1
    assert china_response.json()["data"][0]["category"] == "china_zh"
    assert canada_response.status_code == 200
    assert canada_response.json()["pagination"]["total_items"] == 0
    assert china_export.status_code == 200
    assert "china_zh" in china_export.text
