"""Conservative language classification for invoice source text."""

import re


def infer_invoice_category(source_text: str) -> str:
    """Map Chinese-heavy OCR to China/Chinese, otherwise to Canada/English.

    The project currently exposes these two pilot profiles. This is only a
    language-profile heuristic; it does not infer currency, jurisdiction, or tax.
    """
    chinese_chars = len(re.findall(r"[\u3400-\u9fff]", source_text))
    latin_chars = len(re.findall(r"[A-Za-z]", source_text))
    ratio = chinese_chars / max(1, chinese_chars + latin_chars)
    if chinese_chars >= 5 and ratio >= 0.05:
        return "china_zh"
    return "canada_en"
