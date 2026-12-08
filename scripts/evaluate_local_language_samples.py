"""Run a local OCR + extraction benchmark against English and Chinese samples.

This uses PaddleOCR and an explicitly selected local Ollama model. It does not
invoke a cloud LLM, write invoice records, or include document text / values in
the report.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import time
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from brain.extractor import extract_invoice_data
from core.config import settings
from ingestion.image_processor import process_image


ROOT = Path(__file__).resolve().parents[1]
ENGLISH_DATA = ROOT / "data/hf_datasets/voxel51"
ENGLISH_ANNOTATIONS = ROOT / "data/hf_temp/samples.json"
CHINESE_DATA = ROOT / "data/ocr/jimeng"
CANADA_DATASET = ROOT / "data/hf_datasets/hyperbots/test.jsonl"
CHINESE_ANCHORS = {
    "invoice-1.png": {
        "invoice_heading": "增值税专用发票",
        "subtotal": "5000.00",
        "tax": "300.00",
        "total": "5300.00",
    }
}


def _normalize(value: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", str(value).lower())


def _normalize_amount(value: Any) -> str:
    cleaned = re.sub(r"[^0-9,.-]", "", str(value))
    if "," in cleaned and "." in cleaned:
        decimal_separator = "," if cleaned.rfind(",") > cleaned.rfind(".") else "."
        grouping_separator = "." if decimal_separator == "," else ","
        cleaned = cleaned.replace(grouping_separator, "").replace(decimal_separator, ".")
    elif "," in cleaned:
        cleaned = cleaned.replace(",", "." if len(cleaned.rsplit(",", 1)[-1]) == 2 else "")
    try:
        return f"{Decimal(cleaned):.2f}"
    except (InvalidOperation, ValueError):
        return ""


def _english_references(limit: int, offset: int = 0) -> list[tuple[Path, dict[str, str]]]:
    if not ENGLISH_ANNOTATIONS.exists():
        return []
    samples = json.loads(ENGLISH_ANNOTATIONS.read_text()).get("samples", [])
    results = []
    for sample in samples:
        filename = Path(sample.get("filepath", "")).name
        image = ENGLISH_DATA / filename
        annotation_text = sample.get("json_annotation")
        if not image.is_file() or not annotation_text:
            continue
        annotation = json.loads(annotation_text)
        invoice = annotation.get("invoice", {})
        total = annotation.get("subtotal", {}).get("total", "")
        references = {
            "invoice_number": str(invoice.get("invoice_number", "")),
            "invoice_date": str(invoice.get("invoice_date", "")),
            "seller_name": str(invoice.get("seller_name", "")),
            "total": str(total),
        }
        results.append((image, references))
    return results[offset : offset + limit]


async def _run(args: argparse.Namespace) -> dict[str, Any]:
    settings.LLM_MODEL = f"ollama/{args.local_llm_model}"
    report: dict[str, Any] = {
        "ocr_engine": "PaddleOCR (local)",
        "extractor_model": f"Ollama {args.local_llm_model} (local)",
        "cloud_llm_used": False,
    }
    english_items = []
    for image, references in _english_references(args.english_limit, args.english_offset):
        started = time.perf_counter()
        result = await process_image(image, provider_id="paddleocr")
        raw_text = result.get("text", "")
        extracted = await extract_invoice_data(raw_text, {"market_category": "canada_en"})
        date_match = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", references["invoice_date"])
        expected_date = f"{date_match.group(3)}-{int(date_match.group(1)):02d}-{int(date_match.group(2)):02d}" if date_match else references["invoice_date"]
        predicted = {
            "invoice_number": extracted.invoice_number or "",
            "invoice_date": extracted.invoice_date.isoformat() if extracted.invoice_date else "",
            "seller_name": extracted.vendor_name or "",
            "total": str(extracted.total_amount or ""),
        }
        hits = {
            "invoice_number": _normalize(predicted["invoice_number"]) == _normalize(references["invoice_number"]),
            "invoice_date": predicted["invoice_date"] == expected_date,
            "seller_name": _normalize(predicted["seller_name"]) == _normalize(references["seller_name"]),
            "total": _normalize_amount(predicted["total"]) == _normalize_amount(references["total"]),
        }
        present = {key: bool(value) for key, value in predicted.items()}
        currency = (extracted.currency or "").upper()
        explicit_currency_codes = re.findall(r"\b(?:USD|CAD|CNY|RMB|EUR|GBP)\b", raw_text.upper())
        english_items.append({
            "file": image.name,
            "ocr_characters": len(raw_text),
            "ocr_reference_text_hits": {key: bool(_normalize(value) and _normalize(value) in _normalize(raw_text)) for key, value in references.items()},
            "reference_field_hits": hits,
            "predicted_field_present": present,
            "currency_returned": bool(currency),
            "currency_has_explicit_code_evidence": currency in explicit_currency_codes if currency else None,
            "unverified_confidence_is_null": extracted.extraction_confidence is None,
            "elapsed_seconds": round(time.perf_counter() - started, 2),
        })

    english_field_count = sum(len(item["reference_field_hits"]) for item in english_items)
    english_hit_count = sum(sum(item["reference_field_hits"].values()) for item in english_items)
    english_text_hit_count = sum(sum(item["ocr_reference_text_hits"].values()) for item in english_items)
    english_present_count = sum(sum(item["predicted_field_present"].values()) for item in english_items)
    english_documents_with_missing_fields = sum(
        not all(item["predicted_field_present"].values()) for item in english_items
    )
    english_documents_needing_review = sum(
        not all(item["reference_field_hits"].values()) for item in english_items
    )
    report["english_synthetic"] = {
        "dataset": "Voxel51/high-quality-invoice-images-for-ocr (local annotated subset)",
        "documents": len(english_items),
        "field_text_hit_count": english_text_hit_count,
        "field_text_hit_denominator": english_field_count,
        "field_text_hit_rate": round(english_text_hit_count / english_field_count, 4) if english_field_count else None,
        "structured_exact_field_count": english_hit_count,
        "structured_exact_field_denominator": english_field_count,
        "structured_exact_field_rate": round(english_hit_count / english_field_count, 4) if english_field_count else None,
        "predicted_non_null_field_count": english_present_count,
        "exact_match_rate_among_predicted_fields": round(english_hit_count / english_present_count, 4) if english_present_count else None,
        "documents_with_missing_reference_fields": english_documents_with_missing_fields,
        "documents_needing_review": english_documents_needing_review,
        "document_review_rate": round(
            english_documents_needing_review / len(english_items), 4
        ) if english_items else None,
        "documents_detail": english_items,
        "metric_note": "OCR text contains the annotated value; this is not structured extraction accuracy.",
        "structured_metric_note": "Exact match against synthetic ground truth after amount/date normalization; this is not a real-customer accuracy estimate.",
        "review_metric_note": "Review means at least one of the four evaluated core fields is missing or differs from its reference value.",
    }

    canada_rows = []
    if CANADA_DATASET.exists():
        canada_rows = [
            json.loads(line)
            for line in CANADA_DATASET.read_text().splitlines()
            if line.strip() and json.loads(line).get("country") == "CA"
        ][: args.canada_limit]
    canada_items = []
    for row in canada_rows:
        started = time.perf_counter()
        raw_text = row.get("ocr_text", "")
        extracted = await extract_invoice_data(raw_text, {"market_category": "canada_en"})
        expected = row["labels"]["entities"]
        expected_date = expected.get("date") or ""
        predicted = {
            "invoice_number": extracted.invoice_number or "",
            "date": extracted.invoice_date.isoformat() if extracted.invoice_date else "",
            "due_date": extracted.due_date.isoformat() if extracted.due_date else "",
            "vendor_name": extracted.vendor_name or "",
            "currency": (extracted.currency or "").upper(),
            "subtotal": str(extracted.subtotal or ""),
            "tax_amount": str(extracted.tax_amount or ""),
            "total_amount": str(extracted.total_amount or ""),
        }
        references = {
            "invoice_number": str(expected.get("invoice_number") or ""),
            "date": str(expected_date),
            "due_date": str(expected.get("due_date") or ""),
            "vendor_name": str(expected.get("vendor_name") or ""),
            "currency": str(expected.get("currency") or "").upper(),
            "subtotal": str(expected.get("subtotal") or ""),
            "tax_amount": str(expected.get("tax_amount") or ""),
            "total_amount": str(expected.get("total_amount") or ""),
        }
        hits = {}
        for key, reference in references.items():
            if key in {"subtotal", "tax_amount", "total_amount"}:
                hits[key] = _normalize_amount(predicted[key]) == _normalize_amount(reference)
            elif key == "currency":
                hits[key] = predicted[key] == reference
            else:
                hits[key] = _normalize(predicted[key]) == _normalize(reference)
        present = {key: bool(value) for key, value in predicted.items()}
        explicit_currency_codes = re.findall(r"\b(?:USD|CAD|CNY|RMB|EUR|GBP)\b", raw_text.upper())
        has_ca_dollar_symbol = bool(re.search(r"\bCA\$|\bC\$", raw_text, flags=re.IGNORECASE))
        canada_items.append({
            "id": row["id"],
            "layout": row.get("layout"),
            "field_hits": hits,
            "predicted_field_present": present,
            "currency_has_explicit_code_or_market_symbol": (
                predicted["currency"] in explicit_currency_codes
                or (predicted["currency"] == "CAD" and has_ca_dollar_symbol)
            ) if predicted["currency"] else None,
            "needs_review": not all(hits.values()),
            "unverified_confidence_is_null": extracted.extraction_confidence is None,
            "elapsed_seconds": round(time.perf_counter() - started, 2),
        })

    canada_field_count = sum(len(item["field_hits"]) for item in canada_items)
    canada_hit_count = sum(sum(item["field_hits"].values()) for item in canada_items)
    canada_present_count = sum(sum(item["predicted_field_present"].values()) for item in canada_items)
    report["canada_hyperbots_synthetic"] = {
        "dataset": "hyperbots-inc/synthetic-invoice-extraction (Canada rows; OCR-style text, not image OCR)",
        "documents": len(canada_items),
        "field_count": canada_field_count,
        "exact_field_count": canada_hit_count,
        "exact_field_rate": round(canada_hit_count / canada_field_count, 4) if canada_field_count else None,
        "predicted_non_null_field_count": canada_present_count,
        "exact_match_rate_among_predicted_fields": round(
            canada_hit_count / canada_present_count, 4
        ) if canada_present_count else None,
        "documents_needing_review": sum(item["needs_review"] for item in canada_items),
        "document_review_rate": round(
            sum(item["needs_review"] for item in canada_items) / len(canada_items), 4
        ) if canada_items else None,
        "documents_detail": canada_items,
        "metric_note": "Synthetic Canadian gold labels; exact field comparison. Review rate means any of the eight evaluated fields is missing or mismatched. Input uses dataset-provided OCR-style text and does not measure OCR accuracy.",
    }

    chinese_images = sorted(CHINESE_DATA.glob("invoice-*.png"))[: args.chinese_limit]
    chinese_items = []
    for image in chinese_images:
        started = time.perf_counter()
        result = await process_image(image, provider_id="paddleocr")
        raw_text = result.get("text", "")
        extracted = await extract_invoice_data(raw_text, {"market_category": "china_zh"})
        anchors = CHINESE_ANCHORS.get(image.name, {})
        hits = {key: value in raw_text for key, value in anchors.items()}
        structured_hits = {}
        if image.name == "invoice-1.png":
            structured_hits = {
                "subtotal": _normalize_amount(extracted.subtotal) == _normalize_amount(anchors["subtotal"]),
                "tax_amount": _normalize_amount(extracted.tax_amount) == _normalize_amount(anchors["tax"]),
                "total_amount": _normalize_amount(extracted.total_amount) == _normalize_amount(anchors["total"]),
            }
        structured_present = {
            "subtotal": extracted.subtotal is not None,
            "tax_amount": extracted.tax_amount is not None,
            "total_amount": extracted.total_amount is not None,
        }
        currency = (extracted.currency or "").upper()
        explicit_currency_codes = re.findall(r"\b(?:USD|CAD|CNY|RMB|EUR|GBP)\b", raw_text.upper())
        cjk_count = len(re.findall(r"[\u4e00-\u9fff]", raw_text))
        chinese_items.append({
            "file": image.name,
            "ocr_characters": len(raw_text),
            "cjk_characters": cjk_count,
            "manual_anchor_hits": hits,
            "structured_exact_field_hits": structured_hits,
            "structured_field_present": structured_present,
            "currency_returned": bool(currency),
            "currency_has_explicit_code_evidence": currency in explicit_currency_codes if currency else None,
            "unverified_confidence_is_null": extracted.extraction_confidence is None,
            "elapsed_seconds": round(time.perf_counter() - started, 2),
        })

    anchor_count = sum(len(item["manual_anchor_hits"]) for item in chinese_items)
    anchor_hits = sum(sum(item["manual_anchor_hits"].values()) for item in chinese_items)
    structured_items = [item for item in chinese_items if item["structured_exact_field_hits"]]
    structured_count = sum(len(item["structured_exact_field_hits"]) for item in structured_items)
    structured_hits = sum(
        sum(item["structured_exact_field_hits"].values()) for item in structured_items
    )
    structured_present_count = sum(
        sum(item["structured_field_present"].values()) for item in structured_items
    )
    chinese_documents_needing_review = sum(
        not all(item["structured_exact_field_hits"].values())
        for item in structured_items
    )
    report["chinese_local"] = {
        "dataset": "data/ocr/jimeng (AI-generated local invoice images)",
        "documents": len(chinese_items),
        "manual_anchor_hit_count": anchor_hits,
        "manual_anchor_hit_denominator": anchor_count,
        "manual_anchor_hit_rate": round(anchor_hits / anchor_count, 4) if anchor_count else None,
        "structured_exact_field_count": structured_hits,
        "structured_exact_field_denominator": structured_count,
        "structured_exact_field_rate": round(structured_hits / structured_count, 4) if structured_count else None,
        "structured_predicted_non_null_field_count": structured_present_count,
        "structured_exact_match_rate_among_predicted_fields": round(
            structured_hits / structured_present_count, 4
        ) if structured_present_count else None,
        "documents_needing_review": chinese_documents_needing_review,
        "document_review_rate": round(
            chinese_documents_needing_review / len(structured_items), 4
        ) if structured_items else None,
        "documents_detail": chinese_items,
        "metric_note": "Only invoice-1.png has manually read anchor values; other images are language smoke checks.",
    }
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--english-limit", type=int, default=10)
    parser.add_argument("--english-offset", type=int, default=0)
    parser.add_argument("--canada-limit", type=int, default=10)
    parser.add_argument("--chinese-limit", type=int, default=3)
    parser.add_argument("--local-llm-model", default="qwen2.5:7b-instruct")
    parser.add_argument("--output", type=Path, default=ROOT / "output/local_language_sample_report.json")
    args = parser.parse_args()

    report = asyncio.run(_run(args))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    output_path = args.output.resolve()
    try:
        display_path = output_path.relative_to(ROOT)
    except ValueError:
        display_path = output_path
    print(f"Saved aggregate report to {display_path}")


if __name__ == "__main__":
    main()
