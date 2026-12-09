# Documentation

Start with the [project README](../README.md) for setup, commands, architecture, and API entry points. The repository code and OpenAPI schema are authoritative when these notes differ.

## Maintained references

| Document | Scope |
| --- | --- |
| [AgenticAP introduction video](./assets/agenticap-intro.mp4) | 67-second project overview; [English captions](./assets/agenticap-intro.en.srt) and [poster](./assets/agenticap-intro-poster.jpg) |
| [Product and pilot plan](./AgenticAP-GTM-Market-Development-Plan.md) | Initial market assumptions and a customer-sample pilot |
| [Duplicate processing](./duplicate-processing-logic.md) | Hashing, duplicate detection, and version handling |
| [Full data import and vector indexing](../scripts/README.md#processing) | Idempotent `data/` import, audit report, OCR language profiles, and vector backfill commands |
| [Query strategy analysis](./query-strategy-analysis.md) | Retrieval design notes; recommendations are proposals unless reflected in code |
| [Resilient configuration](./resilient-configuration.md) | Runtime module/stage configuration concepts and APIs |

## API areas

- Health: `GET /health`
- Invoices: `/api/v1/invoices` and `/api/v1/invoices/analytics/*`
- Uploads: `/api/v1/uploads/*`
- Chat: `/api/v1/chatbot/*`
- Quality: `/api/v1/quality/*`
- OCR: `/api/v1/ocr/*`

## User interfaces

- React / Next.js: primary UI, started with `./bin/demo.sh` at port 3000.
- Streamlit: legacy dashboard, started with `./bin/frontend-3.sh` at port 8501.
