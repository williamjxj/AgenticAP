# AI-Invoice: AI-driven accounts payable automation

**AI-Invoice** ingests heterogeneous invoices (PDF, Excel, images) and turns them into structured fields using LLM-led pipelines—**without maintaining vendor-specific templates**.

It covers the lifecycle from ingestion through extraction, validation, and routing. Broader goals (GL coding, approvals, ERP handoff) are on the [roadmap](#roadmap).

## AgenticAP in 67 seconds

See how AgenticAP takes invoices from mixed-format intake through validation and source-grounded retrieval.

[![Play the AgenticAP project introduction](https://pub-8cdcaca0d65340d2a1b31590b3571f34.r2.dev/ai-invoices/agenticap-intro-poster.jpg)](https://pub-8cdcaca0d65340d2a1b31590b3571f34.r2.dev/ai-invoices/agenticap-intro.mp4)

[Open or download the video](https://pub-8cdcaca0d65340d2a1b31590b3571f34.r2.dev/ai-invoices/agenticap-intro.mp4) · [English captions](https://pub-8cdcaca0d65340d2a1b31590b3571f34.r2.dev/ai-invoices/agenticap-intro.en.srt)

---

## What this platform does

| Capability | Description |
| :--- | :--- |
| **Zero-template extraction** | The model reads layout and content variations and maps them to shared schemas—no fixed per-vendor layouts or manual template maintenance. |
| **Self-correcting validation** | Failed checks can trigger alternate extraction strategies before an item is sent to human review. |
| **Multi-format ingestion** | One funnel for **PDF**, **Excel/CSV**, and **images** (PNG, JPG, WEBP, etc.). |
| **Duplicate control** | SHA-256 content hashing skips completed duplicates; failed or source-text-empty records retry in place, while explicit force reprocessing creates a new version ([details](./docs/duplicate-processing-logic.md)). |
| **RAG & chat** | Semantic lookup uses source OCR text indexed in **pgvector** + sentence-transformers; structured counts and sums use SQL. Model-extracted fields are not used as vector evidence. |
| **Resilience** | Pluggable-style configuration for runtime behavior ([resilient configuration](./docs/resilient-configuration.md)). |
| **Scale-out helpers** | CLI **`--concurrency`** (default `2`) and **`--background`** to queue work through the API/job path. |
| **REST API** | Async processing, uploads, exports, chat, quality, and OCR admin/compare under `/api/v1`. |

---

## Tech stack

Aligned with `pyproject.toml` (exact versions live there).

| Layer | Technology |
| :--- | :--- |
| **AI / extraction** | LlamaIndex (structured extraction), DeepSeek (chat / LLM), Docling (PDF → markdown) |
| **OCR** | **PaddleOCR** for raster images (and rasterized PDF pages in OCR fallback); PDF text via Docling / PyPDF |
| **Persistence** | PostgreSQL, **pgvector**, **pgqueuer** |
| **API** | **FastAPI** (`interface/api/`), async SQLAlchemy, Pydantic v2 |
| **UI** | **Next.js + React** (`frontend/`), Tailwind CSS and shadcn-style components; Streamlit remains available as a legacy dashboard |
| **Migrations** | **Alembic** |
| **Deployment** | **Docker Compose**; local workflows via `bin/*.sh` |

PyPI keywords include `invoice`, `ocr`, `rag`, `fastapi`, `streamlit`; other heavy deps (PaddleOCR, Docling, LlamaIndex, …) are listed in `pyproject.toml`.

---

## Repository layout

| Path | Role |
| :--- | :--- |
| **`brain/`** | Agent-style logic (e.g. chatbot orchestration, retrieval helpers) |
| **`core/`** | Config, database, models, OCR registry, resilience hooks |
| **`ingestion/`** | File discovery, PDF / Excel / image processors, handoff to extraction |
| **`interface/`** | FastAPI REST API and legacy Streamlit dashboard |
| **`frontend/`** | React web UI: invoice queue, upload, review details, pilot metrics, OCR and invoice chat |
| **`scripts/`** | CLI for API batches, content-deduplicated full-data imports, vector backfills, and diagnostics |
| **`specs/`** | Local Spec Kit plans (gitignored; not needed to run the app) |
| **`tests/`** | Pytest (unit, integration, contract) |
| **`bin/`** | Setup, API, dashboard, batch processing |

Folders like **`.cursor/`** or **`.agent/`** (if present) are editor-only—not part of the runtime app.

---

---

## Screenshots

| Overview | Invoice list & bulk actions |
|----------|-----------------------------|
| ![E-Invoice Review Dashboard – overview, filters, and status distribution](assets/1.png) | ![Invoice list table, export, and bulk reprocess](assets/2.png) |

| Invoice detail & extracted data | Validation analysis |
|---------------------------------|---------------------|
| ![Single invoice view with file preview and extracted fields](assets/3.png) | ![Validation rules: passed, failed, and warnings](assets/4.png) |

| Upload files | Chat with invoices |
|--------------|--------------------|
| ![Drag-and-drop upload for PDF, Excel, and images](assets/5.png) | ![Natural-language chatbot over invoice data](assets/6.png) |

| Quality metrics | Financial summary |
|-----------------|-------------------|
| ![Extraction quality, confidence, and format distribution](assets/7.png) | ![Total amount, tax breakdown, and currency distribution](assets/8.png) |

---

## Quick start

### Prerequisites
- Python 3.12.2+
- Docker and Docker Compose
- PostgreSQL (via Docker in the default setup)

```bash
docker-compose up -d
```

### Setup and run
```bash
# Initial setup (venv, dependencies, database, migrations)
./bin/start-1.sh

# Start the full demo (React UI → http://localhost:3000, API → http://localhost:8000)
./bin/demo.sh

# Streamlit dashboard (legacy UI, port 8501)
./bin/frontend-3.sh

# API only (port 8000)
./bin/backend-2.sh
```

---

## Usage

### Batch processing
```bash
./bin/process-4.sh

# Requires the API started by ./bin/backend-2.sh (or ./bin/demo.sh).
python scripts/process_invoices.py --dir data --recursive --concurrency 2
python scripts/process_invoices.py --dir data --recursive --background
```

Flags: `--dir` / `-d`, `--pattern` / `-p`, `--recursive` / `-r`, `--force` / `-f`, `--concurrency` / `-n` (default `2`), `--background` / `-b`, `--category` / `-c`, `--group` / `-g`, `--api-url`, `--data-root`. See `scripts/process_invoices.py --help`.

### Full `data/` import with deduplication and audit
Start the API first, then inventory and process supported source documents with automatic English/Chinese profile classification:

```bash
venv/bin/python scripts/process_data_resources.py --dry-run
venv/bin/python scripts/process_data_resources.py
venv/bin/python scripts/reindex_invoice_vectors.py
```

The importer collapses identical files by SHA-256, skips completed records with source OCR text, and retries failed or text-empty records in place. Encrypted copies and annotation/metadata files are excluded. The JSON report at `output/data_resource_import_report.json` records exclusions, duplicate paths, database/vector integrity, category totals, validation flags, and conservative review candidates. Category selection is a language heuristic only; it does not infer currency, jurisdiction, or tax treatment.

### Single file via API
```bash
curl -X POST "http://localhost:8000/api/v1/invoices/process" \
  -H "Content-Type: application/json" \
  -d '{"file_path": "invoice-1.png"}'
```

### Where to look
- **React web UI:** [http://localhost:3000](http://localhost:3000) (started by `./bin/demo.sh`)
- **Streamlit legacy dashboard:** [http://localhost:8501](http://localhost:8501) (`./bin/frontend-3.sh`)
- **OpenAPI / docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Frontend development:** `cd frontend && NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1 npm run dev`.

---

## Architecture diagrams

These complement [Tech stack](#tech-stack) and [What this platform does](#what-this-platform-does).

### 1. Ingestion → extraction → storage

Documents are processed **once** at ingest; extracted data is stored for dashboards, API, and chat.

```mermaid
graph TB
    subgraph "Ingestion Sources"
        A1[PDF Files]
        A2[Excel/CSV Files]
        A3[Images: PNG/JPG/WEBP/AVIF]
    end
    
    subgraph "Universal Ingestion Funnel"
        B[File Discovery & Hashing]
        C{File Type Router}
    end
    
    subgraph "Format-Specific Processing"
        D1[PDF Processor<br/>Docling/PyPDF]
        D2[Excel Processor<br/>Pandas Agent]
        D3[Image Processor<br/>PaddleOCR/Docling]
    end
    
    subgraph "AI Extraction Layer"
        E[LlamaIndex Agentic AI<br/>Structured Extraction]
        F[Pydantic Schema<br/>Validation Agent]
    end
    
    subgraph "Storage & Indexing"
        G[(PostgreSQL<br/>Invoices + ExtractedData)]
        H[(pgvector<br/>Embeddings)]
        I[(MinIO<br/>File Storage)]
    end
    
    A1 --> B
    A2 --> B
    A3 --> B
    B --> C
    
    C -->|PDF| D1
    C -->|Excel/CSV| D2
    C -->|Image| D3
    
    D1 --> E
    D2 --> E
    D3 --> E
    
    E --> F
    F -->|Valid| G
    F -->|Invalid| J[Human Review Queue]
    
    G --> H
    G --> I
    
    style E fill:#e1f5ff
    style F fill:#fff4e1
    style G fill:#e8f5e9
    style H fill:#f3e5f5
```

**Diagram notes:** Source OCR embeddings are stored during ingest for semantic search; the chatbot can fall back to SQL if vectors are missing. Extracted records and validation flags remain stored for human review before downstream accounting action.

---

### 2. RAG chat (read-only over stored data)

The chatbot does **not** re-run extraction; it retrieves from what is already stored.

```mermaid
graph TB
    subgraph "User Interface"
        U[User Natural Language Query]
    end
    
    subgraph "Session & Rate Limiting"
        S1[Session Manager<br/>Context: Last 10 Messages]
        S2[Rate Limiter<br/>20 queries/min]
    end
    
    subgraph "Query Processing"
        Q1[Intent Classification<br/>FIND_INVOICE / AGGREGATE / LIST]
        Q2{Query Type?}
    end
    
    subgraph "Hybrid Retrieval Strategy"
        R1[Vector Search RAG<br/>pgvector + sentence-transformers]
        R2[SQL Text Search FALLBACK<br/>UUID / Filename / Vendor]
        R3[SQL Aggregate DIRECT<br/>Year/Month/Vendor Filters]
    end
    
    subgraph "Data Retrieval"
        D[(PostgreSQL<br/>Invoices + ExtractedData)]
    end
    
    subgraph "Response Generation"
        L[DeepSeek Chat LLM<br/>Natural Language Response]
    end
    
    U --> S1
    S1 --> S2
    S2 --> Q1
    Q1 --> Q2
    
    Q2 -->|Semantic Query| R1
    Q2 -->|Aggregate Query| R3
    
    R1 -->|No Results| R2
    R1 -->|Found| D
    R2 --> D
    R3 --> D
    
    D --> L
    L --> U
    
    style Q1 fill:#fff4e1
    style R1 fill:#f3e5f5
    style R2 fill:#e8f5e9
    style R3 fill:#e8f5e9
    style L fill:#e1f5ff
```

**Diagram notes:** Order of use is typically vector search → SQL text search → SQL aggregates. True parallel hybrid search (e.g. RRF across vector + SQL) is a future enhancement.

---

## Pilot scope

The first paid pilot is a bounded test on a customer-approved invoice batch. It focuses on English and Chinese invoice intake, human review of uncertain fields, and a report of verified field accuracy, review share, and hands-on time. Broader accounting automation should follow evidence from the sample, not precede it.

---

## Documentation

- **[Docs index](./docs/README.md)** — Maintained technical notes and product plan
- **[Duplicate processing logic](./docs/duplicate-processing-logic.md)** — Hashing and versioning
- **[Resilient configuration](./docs/resilient-configuration.md)** — Runtime module configuration
- **[Product and pilot plan](./docs/AgenticAP-GTM-Market-Development-Plan.md)** — Initial market and pilot assumptions
