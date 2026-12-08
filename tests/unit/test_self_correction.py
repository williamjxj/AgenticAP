"""Unit tests for self-correction refinement logic."""

import pytest
from decimal import Decimal
import json
from unittest.mock import MagicMock, patch
from brain.schemas import ExtractedDataSchema, ValidationRuleResult
from brain.extractor import refine_extraction


@pytest.mark.asyncio
async def test_refine_extraction_simulated():
    """Test refinement loop simulation."""
    previous_data = ExtractedDataSchema(
        vendor_name="Test Vendor",
        subtotal=Decimal("100.00"),
        tax_amount=Decimal("10.00"),
        total_amount=Decimal("120.00"),  # Fails math check
        extraction_confidence=Decimal("0.3"),
    )

    validation_errors = [
        ValidationRuleResult(
            rule_name="math_check_subtotal_tax", status="failed", error_message="100 + 10 != 120"
        )
    ]

    mock_response = MagicMock()
    mock_response.choices[0].message.content = json.dumps(
        {
            "vendor_name": "Test Vendor",
            "subtotal": 100.00,
            "tax_amount": 10.00,
            "total_amount": 110.00,
            "currency": "USD",
            "extraction_confidence": 0.99,
        }
    )
    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = mock_response

    with (
        patch("brain.extractor._resolve_llm_provider", return_value="openai"),
        patch("openai.OpenAI", return_value=mock_client),
    ):
        refined = await refine_extraction(
            "Raw text contents...",
            previous_data,
            validation_errors,
            metadata={"market_category": "china_zh"},
        )
        prompt = mock_client.chat.completions.create.call_args.kwargs["messages"][0]["content"]

    assert refined.extraction_confidence is None
    assert refined.vendor_name == previous_data.vendor_name
    assert refined.total_amount == Decimal("110.00")
    assert "Selected review profile: China / Chinese" in prompt
