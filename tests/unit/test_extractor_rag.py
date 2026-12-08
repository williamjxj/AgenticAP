"""Unit tests for LlamaIndex RAG-based extraction."""

import pytest
from unittest.mock import MagicMock, patch
from decimal import Decimal
import json
from brain.extractor import extract_invoice_data
from brain.extractor import (
    _currency_supported_by_text,
    _currency_from_explicit_text,
    _explicit_final_total,
    _market_profile_instruction,
    _resolve_llm_provider,
    _resolve_ollama_model,
)
from core.config import settings


@pytest.mark.asyncio
async def test_extract_invoice_data_basic():
    """Test basic extraction with mocked LlamaIndex components."""
    raw_text = "Invoice from Acme Corp. Number: INV-123. Total: $100.00"

    payload = {
        "vendor_name": "Acme Corp",
        "invoice_number": "INV-123",
        "total_amount": 100.00,
        "currency": "$",
        "extraction_confidence": 0.95,
    }
    mock_response = MagicMock()
    mock_response.choices[0].message.content = json.dumps(payload)
    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = mock_response

    with (
        patch("brain.extractor._resolve_llm_provider", return_value="openai"),
        patch("openai.OpenAI", return_value=mock_client),
    ):
        result = await extract_invoice_data(raw_text, {"market_category": "china_zh"})

        assert result.vendor_name == "Acme Corp"
        assert result.invoice_number == "INV-123"
        assert result.total_amount == Decimal("100.00")
        assert result.raw_text == raw_text
        assert result.extraction_confidence is None
        assert result.currency is None
        system_prompt = mock_client.chat.completions.create.call_args.kwargs["messages"][0]["content"]
        assert "Selected review profile: China / Chinese" in system_prompt
        assert "never infer CNY" in system_prompt
        assert "A currency symbol alone" in system_prompt
        assert "total_amount is the final invoice amount due in the summary" in system_prompt
        assert "Subtotal and tax are components" in system_prompt
        assert "final/rightmost Gross worth value" in system_prompt


@pytest.mark.asyncio
async def test_extract_invoice_data_empty():
    """Test extraction with empty input."""
    result = await extract_invoice_data("")
    assert result.extraction_confidence is None
    assert result.raw_text == ""


def test_market_profiles_only_add_label_guidance():
    canada = _market_profile_instruction("canada_en")
    china = _market_profile_instruction("china_zh")

    assert "GST/HST/PST" in canada
    assert "never infer CAD" in canada
    assert "价税合计" in china
    assert "never infer CNY" in china
    assert _market_profile_instruction("unknown") == ""


def test_currency_requires_explicit_text_evidence():
    assert _currency_supported_by_text("USD", "Total: $42.00") is None
    assert _currency_supported_by_text("CAD", "Amount CAD 42.00") == "CAD"
    assert _currency_supported_by_text("CAD", "Subtotal CA$2,431.98") == "CAD"
    assert _currency_supported_by_text("元", "金额 42.00 元") is None
    assert _currency_supported_by_text("RMB", "人民币 42.00") == "CNY"
    assert _currency_from_explicit_text("Subtotal CA$2,431.98") == "CAD"
    assert _currency_from_explicit_text("Total: $42.00") is None


def test_explicit_summary_total_is_grounded_and_conflicts_abstain():
    assert _explicit_final_total("Amount Due CA$2,553.58") == Decimal("2553.58")
    assert _explicit_final_total("价税合计 5300.00 元") == Decimal("5300.00")
    assert _explicit_final_total("Amount Due 100.00 Balance Due 200.00") is None
    gross_summary = (
        "SUMMARY VAT [%] Net worth VAT Gross worth 10% 211,77 21,18 232,95 "
        "Total $ 211,77 $ 21,18 $ 232,95"
    )
    assert _explicit_final_total(gross_summary) == Decimal("232.95")


def test_ollama_provider_requires_explicit_model_prefix(monkeypatch):
    monkeypatch.setattr(settings, "LLM_MODEL", "ollama/qwen2.5:7b-instruct")

    assert _resolve_llm_provider() == "ollama"
    assert _resolve_ollama_model() == "qwen2.5:7b-instruct"


@pytest.mark.asyncio
async def test_ollama_extraction_uses_local_openai_compatible_endpoint(monkeypatch):
    monkeypatch.setattr(settings, "LLM_MODEL", "ollama/qwen2.5:7b-instruct")
    mock_response = MagicMock()
    mock_response.choices[0].message.content = '{"vendor_name":"Local Vendor","currency":null}'
    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = mock_response

    with patch("openai.OpenAI", return_value=mock_client) as openai_client:
        result = await extract_invoice_data("Supplier: Local Vendor. Total: 5.00")

    openai_client.assert_called_once_with(api_key="ollama", base_url=settings.OLLAMA_BASE_URL)
    assert mock_client.chat.completions.create.call_args.kwargs["model"] == "qwen2.5:7b-instruct"
    assert result.vendor_name == "Local Vendor"
