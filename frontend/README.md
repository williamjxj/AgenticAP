# React web UI

This is the primary browser interface, built with Next.js 16, React 19, Tailwind CSS, and the shared FastAPI service.

## Run locally

Start the API and database from the repository root, then run:

```bash
cd frontend
npm ci
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1 npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The API base URL must include `/api/v1`; for the full local stack, use `./bin/demo.sh` from the repository root.

## Checks

```bash
npm run lint
npm test
npm run build
```

The routes cover the overview, invoice queue and detail, uploads, pilot metrics, OCR, and invoice chat. Follow [`AGENTS.md`](./AGENTS.md) for the Next.js version-specific implementation rules.
