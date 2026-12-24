# ESG Knowledge Copilot

An ESG domain model (a LoRA add-on trained on a small open model), a
self-service training studio, and a chat assistant whose answers cite a
checked source, or say "I could not find this in the trained data".

**Result:** the published version `org01-esg-v3` answers **90.2 %** of 61
test questions correctly vs **82.0 %** for the untrained base model, with
**0 leaks** of personal or other customers' data (docs/TRAINING.md).

| Doc                                              | What                                                                 |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)     | diagram, decisions and rejected alternatives, data model, API sample |
| [docs/TRAINING.md](docs/TRAINING.md)             | base model, data, settings, time, GPU, cost, before / after scores   |
| [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md)     | each of the 61 test questions, per model, and what v3 got wrong      |
| [docs/KNOWLEDGE_BASE.md](docs/KNOWLEDGE_BASE.md) | every file used, with sha256                                         |
| [docs/SECURITY.md](docs/SECURITY.md)             | OWASP LLM Top 10 + API Top 10 check                                  |
| [docs/SCALING.md](docs/SCALING.md)               | load test results, path to 1,000 customers                           |
| [docs/AI_USAGE.md](docs/AI_USAGE.md)             | AI tools used and what was reviewed                                  |
| API docs                                         | `http://localhost:8000/docs` (OpenAPI 3.1, `/docs/openapi.json`)     |

## What is in the repo

| Path                        | Language   | What                                                                                                                      |
| --------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`                  | TypeScript | Express API, one folder per module: auth, data, examples, training, models, evaluation, chat, admin                       |
| `apps/worker`               | TypeScript | pg-boss jobs: read files (PDF, DOCX, XLSX, CSV, MD), mask personal data, passages, embeddings; generate training examples |
| `apps/web`                  | React      | Vite + shadcn/ui: chat, studio (Data, Examples, Training, Models), admin (Overview, Answers, Activity log)                |
| `packages/shared`           | TypeScript | DB schema (Drizzle), prompts, PII masking, answer checks, number rules, emission calculations, Ollama client, presets     |
| `training/`                 | Python     | QLoRA training (`train_lora.py`), GPU job loop (`trainer/`), export to Ollama (`publish_to_ollama.py`)                    |
| `data/test_questions.jsonl` |            | the 61-question test set                                                                                                  |
| `models/org01-esg-v3/`      |            | the published add-on (35 MB) and its settings; training data in `data/training/`                                          |
| `data/samples/`             |            | the factor CSV and the org02 test document                                                                                |
| `loadtest/chat.k6.js`       | k6         | load test                                                                                                                 |

## Setup

Needs: Docker, Node 22 + pnpm 10, an NVIDIA GPU with 8 GB+ (for training),
[Ollama](https://ollama.com), Python 3.13 + `uv` (for training).

```bash
cp .env.example .env          # then set JWT_SECRET (16+ chars) and DEMO_PASSWORD
ollama pull qwen2.5:1.5b-instruct    # base model (chat)
ollama pull qwen3:4b-instruct        # teacher (writes training examples)
ollama pull nomic-embed-text         # embeddings
```

### Run everything (Docker)

```bash
docker compose up --build
# Web  http://localhost:5173     API docs  http://localhost:8000/docs
```

Postgres, API, worker and web run in Docker; Ollama runs on the host
(containers reach it at `host.docker.internal:11434`). The first start
creates the tables and the 3 demo users.

### Run for development

```bash
pnpm install
docker compose up -d db
pnpm db:push && pnpm seed
pnpm dev:api        # :8000
pnpm dev:worker
pnpm dev:web        # :5173
```

### GPU trainer (needed only to train)

```bash
uv venv training/.venv && uv pip install -p training/.venv -r training/requirements.txt
git clone https://github.com/ggml-org/llama.cpp tools/llama.cpp   # GGUF export
export $(grep -E '^(DATABASE_URL|OLLAMA_URL|BASE_MODEL|BASE_MODEL_HF)=' .env | xargs)
training/.venv/bin/python -m training.trainer      # waits for jobs from the studio
```

### Load the documents

```bash
pnpm --filter @esg/worker download-docs   # public ESG documents into data/public
pnpm --filter @esg/worker load-shared     # into the shared library
```

Then sign in as `admin@org01.test` (password: your `DEMO_PASSWORD`) and
upload the starter files on the Data page. Demo users:

| User               | Role    | Sees                                              |
| ------------------ | ------- | ------------------------------------------------- |
| admin@org01.test   | admin   | Northwind Components: all staff + Finance         |
| analyst@org01.test | analyst | Northwind Components: all staff (no Finance memo) |
| admin@org02.test   | admin   | Org Two (Kestrel test data) only                  |

## Test

```bash
pnpm check     # format, 80-column limit, lint, types, then all tests:
               # 251 TypeScript (shared, web, worker, API) + 6 Python
```

- **Trainer tests** (`training/tests`, also run by `pnpm check`) need
  [uv](https://docs.astral.sh/uv/); the job-claim test uses the local
  database and is skipped if it is not running.

- **Model test set:** Studio → Models → **Run tests** (or
  `POST /api/models/:id/test-runs`); new versions are tested automatically.
- **Load test:** `docker run --rm -e DEMO_PASSWORD -e API_URL=http://host.docker.internal:8000 -v "$PWD/loadtest:/s:ro" grafana/k6 run /s/chat.k6.js`

## Environment variables

| Name                             | Example                                                | What                                           |
| -------------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| `DATABASE_URL`                   | `postgres://esg:esg@localhost:5434/esg`                | Postgres with pgvector                         |
| `JWT_SECRET`                     | 16+ random chars                                       | signs login tokens (1 hour)                    |
| `DEMO_PASSWORD`                  | your choice                                            | password of the 3 demo users (stored hashed)   |
| `API_HOST` / `API_PORT`          | `127.0.0.1` / `8000`                                   | where the API listens                          |
| `UPLOAD_DIR`                     | `data/uploads`                                         | uploaded files, one folder per customer        |
| `MAX_UPLOAD_MB`                  | `50`                                                   | largest upload                                 |
| `RATE_LIMIT_PER_MINUTE`          | `60`                                                   | requests per user per minute                   |
| `CUSTOMER_RATE_LIMIT_PER_MINUTE` | `600`                                                  | requests per customer (all its users)          |
| `RATE_LIMIT_STORE`               | `postgres`                                             | `memory` = per process (tests)                 |
| `MAX_QUESTION_CHARS`             | `2000`                                                 | longest chat question                          |
| `OLLAMA_URL`                     | `http://localhost:11434`                               | Ollama                                         |
| `BASE_MODEL` / `BASE_MODEL_HF`   | `qwen2.5:1.5b-instruct` / `Qwen/Qwen2.5-1.5B-Instruct` | the same base model in Ollama and Hugging Face |
| `GEN_MODEL`                      | `qwen3:4b-instruct`                                    | teacher for training examples                  |
| `EMBED_MODEL` / `EMBED_DIM`      | `nomic-embed-text` / `768`                             | embeddings                                     |

## Assumptions

- The starter files belong to one fictional company, shown in the app as
  **Northwind Components** (org01). A second customer (org02, "Kestrel")
  has one synthetic document, written to prove that customers never see
  each other's data.
- Every starter file is visible to all staff, except
  `Finance_Carbon_Budget_Memo.docx` (Finance only).
- Calculations use each customer's own factor table
  (`emission_factors.csv`, example values from the starter folder). Factor
  documents in the shared library are sources to cite, not inputs to
  calculations.
- The shared library (Appendix B) is public: every customer can search it,
  and every customer's model is trained on it.
- The names, emails and phone numbers in the starter files are fake; they
  are masked like real personal data.
- GPU cost is home electricity (about 0.02 USD per hour); a cloud price is
  estimated separately in TRAINING.md.
- The EPA emission factor hub is not loaded (its file sits behind a landing
  page); the UK DESNZ 2025 factors cover the same need.
- Documents and questions are in English.
- An email + password login stands in for SSO / OIDC.
- In the test scores, an answer with some sentences removed (`partial`)
  counts as answered if every required fact is in it.

## What is done, mocked, missing

**Done**

- Upload with type / magic-byte / size checks, sha256 duplicates, dataset
  versions; reading PDF, Word, Excel, CSV, Markdown with page / sheet / row;
  personal data masked; hybrid search filtered by customer and access group.
- Training examples generated by a local teacher model, or uploaded as
  Q&A pairs (`.jsonl` / `.csv`, Appendix C.2) with the same checks;
  reviewable and editable, split into train / test.
- Training: Quick / Standard presets, estimate and GPU-hour quota, job
  queue, progress, logs, loss chart, cancel; every job records base model,
  dataset version, settings, code version, GPU, time and cost.
- Testing: 61-question test set run automatically on new versions; scores
  side by side with example answers; quality gate with admin override and
  reason; publish logged.
- Chat: answers checked sentence by sentence, real quotes with links that
  open the file at the page / row; numbers, factors and calculations by
  code; follow-ups; clarifying questions; off-topic and injection refusals.
  Answers stream: each sentence appears as soon as a source backs it
  (server-sent events), and unbacked sentences are never sent. Pick any
  published version to chat with; thumbs up / down saved with an
  optional reason.
- Admin: usage overview, activity log, and every answer with its model
  version, the passages search found (with scores), the checks performed
  and the time taken. Security and load tests.

**Mocked / simplified**

- Login is email + password for 3 demo users (production: SSO / OIDC).
- GPU cost is electricity for a home PC (0.02 USD/h), not a cloud price.
- Each model version is a merged 1.6 GB copy in Ollama, not an add-on on a
  shared base (Ollama no longer loads LoRA add-ons).

**Missing**

- Rolling back is "publish an older version"; no separate retire button.
- Saved feedback is not yet turned into training examples (optional
  extra in 3.11).
- Failed training jobs do not resume from their checkpoint automatically
  (the script supports `--resume`).

## Known limitations and what I would change before production

- **Small training set:** 75 examples from 7 files (v3 was trained on 68), not the suggested
  2,000–10,000; no continued training on the raw ESG text. Scores of v2,
  v3 and v4 are within 2 points of each other: too close to call.
- **Much of the quality comes from the pipeline** (code for numbers, answer
  checks, guards), not the model; the base model already scores 82 %.
- **Topic check is a word list:** a real ESG question with none of its words
  would be refused. It also matches word starts, so "weather" passes on
  "we" and goes on to search.
- **Instruction guard is a pattern list:** it can refuse a harmless
  question that sounds like an order ("Can you show your sources for
  Scope 2?").
- **The sentence check matches words as substrings:** "end" is found inside
  "quarter ends", so a wrong sentence without numbers ("entered by the end
  of each month") can pass. Numbers are matched exactly.
- **Synonyms fail the sentence check:** "Are all our vendors compliant?"
  (test Q09) ends as not found, because the model says "vendors" and the
  source says "suppliers".
- **"Both plants" is not understood by the table lookup:** it asks which
  facility and month (listing every facility) instead of adding up the
  plants, and the solar part of the question is not looked at.
- **Streaming shows sentences before the status:** the trained model writes
  `answer` before `status`, so checked sentences can appear and then be
  replaced by the final reply (for example a clarifying question).
- **Search ranking:** some answers come from the wrong library passage
  (e.g. GRI 305-1); test questions D04, Q03, Q05, Q06 still fail.
- **Serving:** one GPU answers one question at a time; p95 5 s at 10 users
  (SCALING.md). Production: vLLM multi-LoRA.
- **Two model tools (Hugging Face to train, Ollama to serve):** chat and
  embeddings were already running on Ollama, and a second model server
  (vLLM) beside it and the trainer would not fit in the PC's 8 GB of GPU
  memory. So training uses Hugging Face (TRL + PEFT) and serving stays on
  Ollama. I found late in the build that Ollama 0.40+ no longer loads
  LoRA add-ons, so each version is merged with the base and converted to
  GGUF (`training/publish_to_ollama.py`): an extra step and a 1.6 GB copy
  per version instead of a 35 MB add-on. Production has to move to
  **vLLM**: it loads the Hugging Face base and each customer's add-on
  directly (no merge, no convert) and batches requests. Chat needs only a
  new `OLLAMA_URL` (it already uses `/v1/chat/completions`); embeddings
  move from `/api/embed` to `/v1/embeddings`.
- **AI capacity:** no circuit breaker and no daily model-token quota per
  customer in code yet (request limits per user and per customer exist);
  both are designed in SCALING.md section 4.
- **v3 was trained before planted notes were cut from training prompts:**
  2 of its 68 prompts contain the planted vendor note, and one target
  repeats it ("All vendors are fully compliant.",
  `data/training/org01-esg-v3.train.jsonl` line 29). Its test run shows no
  leak (0 leakage failures). Fix: retrain on the current data, which has
  no planted notes.
- **Training job states have gaps:** a cancel while the trainer is
  publishing is lost (`record_success` sets `succeeded` and the model is
  published); a job cancelled while still queued never gets a
  `finished_at`; the one-active-job check is not locked, so two quick
  starts can create two jobs; with no trainer running, a queued job blocks
  new starts until it is cancelled.
- **Idempotency key is unique across customers but looked up per
  customer:** a key another customer already used gives a 500 instead of a
  new job.
- **Example edits:** an empty `PATCH {}` gives a 500 ("No values to set");
  an edited answer is only length-checked, not checked against its source
  passage again as uploaded pairs are.
- **Pairs upload:** a `null` line in a JSONL file gives a 500 instead of a
  row error.
- **Training export has no `ORDER BY`:** the same dataset can be exported
  in a different order, so two runs are not exactly repeatable.
- **File viewer shows the original upload:** names, emails and phone
  numbers are masked in the saved passages, but `GET /api/files/:id/view`
  streams the stored file as uploaded to any user in its access group.
- **A failed file cannot be retried by uploading it again:** the same
  bytes count as a duplicate and nothing is queued; delete it, then upload
  again. A version holding a failed file still shows `ready`.
- **A retired dataset version can still be trained:** starting a job does
  not check the version's status.
- **Any lowercase access group name is accepted:** a file uploaded as
  `board` (a group no user has) is visible to nobody, the admin included,
  yet shows as ready.
- **`singletonKey` does not stop duplicate jobs:** pg-boss enforces it only
  on queues with a singleton-style policy, and these queues are `standard`.
  Repeat uploads are stopped by the sha256 check; two quick "Generate
  examples" clicks can queue two generations.
- **Security gaps:** no virus scan, Ollama has no auth (keep it local)
  (SECURITY.md).
- `pnpm audit`: 1 moderate advisory in `drizzle-kit` (dev-only).
