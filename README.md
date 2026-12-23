# ESG Knowledge Copilot

A domain model fine-tuned on ESG documents (LoRA add-on on a small open model), a self-service
training studio, and a chat assistant whose every answer cites a verified source.

> **Status:** scaffold. See "What is done / mocked / missing" — kept honest and up to date.

## How it fits together

```
Upload ─▶ worker: parse ─▶ mask PII ─▶ chunk (file + page/row kept) ─▶ embed (Ollama) ─▶ pgvector
                                         │
                                         ├─▶ generate Q&A pairs ─▶ review in studio ─▶ training_job ─▶ GPU trainer (LoRA)
                                         │                                                    └─▶ Ollama model version ─▶ eval ─▶ quality gate ─▶ publish
Chat ─▶ search (customer + access-group filter in SQL) ─▶ model (shared base + customer add-on)
     ─▶ quote verification ─▶ calc helpers for numbers ─▶ answer + sources
```

| Path              | Language   | What                                                                                                                           |
| ----------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `packages/shared` | TypeScript | DB schema (Drizzle), Zod API schemas, prompt, PII masking, quote verification, emission calcs, Ollama client, training presets |
| `apps/api`        | TypeScript | Express API (modules: auth, data, examples, training, models, chat, admin); OpenAPI at `/docs`                                 |
| `apps/worker`     | TypeScript | pg-boss jobs: ingest (PDF/DOCX/XLSX/CSV parsing), example generation, evaluation                                               |
| `apps/web`        | React      | Vite + shadcn/ui: chat, training studio, admin                                                                                 |
| `training/`       | Python     | LoRA training (`train_lora.py`), GPU trainer loop (`trainer/`), Ollama registration (`publish_to_ollama.py`)                   |
| `loadtest/`       | k6 (JS)    | Load test                                                                                                                      |

**Why Python for training only:** LoRA training needs PyTorch + Hugging Face PEFT/TRL; there is no
production-grade equivalent in Node. Everything else is TypeScript. The two sides share no code —
their contract is the `training_job` table and `packages/shared/src/presets.json`.

## Deployment (two machines)

| App machine (no GPU)                  | GPU machine (RTX 3060 Ti, 8 GB)                                   |
| ------------------------------------- | ----------------------------------------------------------------- |
| Postgres + pgvector, API, worker, web | Ollama (base model, customer add-ons, embeddings), Python trainer |

Base model: **Qwen2.5-1.5B-Instruct** (Ollama `qwen2.5:1.5b-instruct`, trained in 4-bit QLoRA).
Every customer version is an Ollama model `FROM` the same base + its own `ADAPTER`, so the base
weights are stored once. Ollama and training take turns on the 8 GB GPU. In production Ollama is
replaced by vLLM multi-LoRA serving (docs/SCALING.md).

## Run

**GPU machine**

```bash
# Ollama must listen on the LAN — firewall port 11434 to the app machine only (Ollama has no auth)
setx OLLAMA_HOST 0.0.0.0              # then restart Ollama
ollama pull qwen2.5:1.5b-instruct
ollama pull qwen2.5:7b-instruct       # Q&A pair generation
ollama pull nomic-embed-text          # embeddings

# Trainer (also needs a llama.cpp checkout for GGUF conversion: LLAMA_CPP_DIR)
pip install torch --index-url https://download.pytorch.org/whl/cu124
pip install -r training/requirements.txt
set DATABASE_URL=postgres://esg:esg@<app-machine-ip>:5432/esg
python -m training.trainer
```

**App machine**

```bash
cp .env.example .env        # set JWT_SECRET, DEMO_PASSWORD (12+ chars), OLLAMA_URL
docker compose up --build
# Web http://localhost:5173    API docs http://localhost:8000/docs
```

Local development without Docker (Postgres still via `docker compose up db`):

```bash
pnpm install
pnpm db:push && pnpm seed
pnpm dev:api    # :8000
pnpm dev:worker
pnpm dev:web    # :5173
```

Load the public ESG documents into the shared library:

```bash
pnpm --filter @esg/worker download-docs   # some files must be downloaded manually; it lists them
pnpm --filter @esg/worker load-shared
```

Tests / checks: `pnpm check` (format, 80-column limit, lint, types, tests) ·
`pnpm format` to fix formatting · `k6 run loadtest/chat.k6.js`

## Environment variables

See [.env.example](.env.example).

## What is done / mocked / missing

- [x] Data model, JWT login (email + scrypt-hashed password) with roles + access groups, tenant-filtered search
- [x] Upload: type allow-list, magic-byte and size checks, sha256 dedupe, audit log
- [x] Ingest: PDF (per page), DOCX (saved page markers), XLSX/CSV (sheet + row); header/footer removal; PII masking
- [x] Emission calc helpers, PII masking, quote verification — unit tested
- [x] Chat pipeline (retrieve → answer → verify), quality-gated publish, job queue with retries + dead-letter
- [x] LoRA training script, GPU trainer loop, Ollama registration
- [ ] Q&A generation, evaluation, streaming, follow-up rewriting, calc intent in chat
- [ ] Studio: review examples, start training with estimate, data summary; admin dashboard
- [ ] Docs: ARCHITECTURE, SCALING, SECURITY, TRAINING, KNOWLEDGE_BASE, AI_USAGE

## Known limitations

- Demo identity source: email + password, demo users seeded from `DEMO_PASSWORD` in `.env` (production: OIDC,
  same JWT handling). Ollama has no auth — keep it on the local machine / firewall.
- `pnpm audit`: 1 moderate advisory in `drizzle-kit` (dev-only schema tool, never runs in the app).
  `exceljs`'s `unzipper`/`uuid` are forced to patched versions via `overrides`.
