# Architecture

## Diagram

```
                       ┌──────────────── Web (React, Vite) ─────────────────┐
                       │ Chat · Studio: Data, Examples, Training, Models ·  │
                       │ Admin: Overview, Answers, Activity log             │
                       └───────────────────────┬────────────────────────────┘
                                               │ JWT (customer, role, groups)
┌──────────────────────── API (Express, TypeScript) ──────────────────────────┐
│ request id → helmet → CORS → rate limit → auth → zod validation → module     │
│ modules: auth · data · examples · training · models · evaluation · chat ·    │
│          admin                                                               │
│ chat: small talk → injection guard → calculation / table lookup (code) →    │
│       topic check → search → cut planted instructions → model → check every │
│       sentence + quote → sources                                             │
└───────┬──────────────────────┬───────────────────────────┬──────────────────┘
        │ jobs (pg-boss)       │ SQL                       │ HTTP
┌───────▼─────────┐   ┌────────▼────────────────────┐   ┌──▼──────────────────┐
│ Worker (Node)   │   │ Postgres 16 + pgvector      │   │ Ollama (GPU)        │
│ ingest: parse → │──▶│ files, passages (+vectors), │◀──│ qwen2.5:1.5b base,  │
│  mask PII →     │   │ examples, jobs, models,     │   │ org01-esg-vN,       │
│  passages →     │   │ test runs, chats, audit     │   │ qwen3:4b teacher,   │
│  embed          │   │ (+ pg-boss job tables)      │   │ nomic-embed-text    │
│ examples: teacher│   └────────▲────────────────────┘   └──▲──────────────────┘
│  Q&A → checks   │            │ training_job (SKIP LOCKED)│ ollama create
└─────────────────┘   ┌────────┴────────────────────┐      │
                      │ Trainer (Python, GPU)       │──────┘
                      │ QLoRA (TRL + PEFT) → merge → │
                      │ GGUF → register version     │
                      └─────────────────────────────┘
API test worker (every 30 s): new model version → run the 61-question test set → scores
```

One request id follows a request through the API logs and is returned with
every chat answer.

## Flow of a customer's data

1. **Upload** (`POST /api/datasets/:id/files`): type checked (extension +
   magic bytes), sha256 for duplicates, stored per customer, new dataset
   version, ingest job queued.
2. **Ingest** (worker): PDF per page, Word per saved page, Excel/CSV per row
   (header kept with each value), Markdown per section; repeated headers
   and footers removed; personal data masked; passages keep file + page /
   sheet + row; embedded with `nomic-embed-text`.
3. **Examples** (worker): the teacher model writes Q&A from passages;
   checks drop weak ones; admin reviews; automatic train / test split.
4. **Training** (Python trainer): QLoRA on the base model, loss chart and
   logs saved to the job; the add-on is merged and registered in Ollama.
5. **Testing** (API test worker): the test set runs against the new
   version; scores and example answers saved; the quality gate decides if it
   may be published.
6. **Chat:** the customer's published version answers, with sources.

## Key decisions and rejected alternatives

| Decision                                                                                                  | Why                                                                                                                                                                         | Rejected                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Fine-tuned small model + search at answer time**                                                        | The trained model learns the domain and the answer format; search supplies current facts with file and page. Data uploaded after training is answerable at once.            | Model-only answers (cannot cite, cannot know new data); search-only with an untrained model (works, but scores lower: 82 % vs 90 %).       |
| **Qwen2.5-1.5B-Instruct + QLoRA**                                                                         | Trains in about 2 minutes on an 8 GB GPU; good instruction following and JSON at this size; open licence.                                                                   | 7B (does not train in 8 GB); full fine-tuning (memory, cost); training from zero (impossible here).                                        |
| **Postgres for everything** (data, pgvector, full-text, pg-boss queue)                                    | One system to run, back up and secure; tenant filter in the same SQL as the vector search; transactions across data and jobs.                                               | A separate vector database (second copy of tenant rules); Redis / BullMQ (another service). Both reconsidered at large scale (SCALING.md). |
| **Hybrid search: vectors + full-text, merged with RRF**, small bonus for the customer's own passages      | Vectors find meaning; keywords find exact codes ("FAC-PUNE", "305-1"). Own data ranks above the 3,600 library passages.                                                     | Vector-only (weak on exact codes and numbers).                                                                                             |
| **Code for numbers** (calculations, factor and facility lookups)                                          | A 1.5B model miscopied numbers (56,700 for 5670) and mixed up rows. Code reads the row and shows it as the source.                                                          | Letting the model calculate or copy numbers.                                                                                               |
| **Every sentence checked against a passage**                                                              | A small model cites the wrong source or invents facts; the check removes what no passage backs.                                                                             | Trusting the model's citations.                                                                                                            |
| **Guards in code** (planted instructions cut, off-topic and injection questions stopped before the model) | Predictable, testable, explainable; the model is only the last line.                                                                                                        | Relying on the system prompt alone (the base model followed the planted note).                                                             |
| **TypeScript everywhere, Python only for training**                                                       | One language for API, worker and web; PyTorch / TRL / PEFT have no Node equivalent. The two sides share only the `training_job` table and `presets.json`.                   | Python API (two languages for app code).                                                                                                   |
| **Express, one folder per module** (routes → controller → service → repository)                           | Widely known, simple middleware chain, every module looks the same.                                                                                                         | Fastify (the first version; rewritten to Express on 23 Dec).                                                                               |
| **Local teacher model** (`qwen3:4b-instruct` in Ollama)                                                   | Customer documents never leave the machine; no API key or cost.                                                                                                             | A hosted large model (better questions, but data leaves and costs per call).                                                               |
| **Stream checked sentences, not raw words** (server-sent events)                                          | The first sentence shows in about 0.4 s instead of waiting for the whole answer, and nothing unchecked reaches the screen: a sentence is sent only once a passage backs it. | Streaming every word as the model writes it: faster, but could show a made-up number before the check removes it.                          |
| **Ollama for serving**                                                                                    | One command on one PC; runs GGUF on the GPU.                                                                                                                                | vLLM multi-LoRA: the production choice (SCALING.md), heavier for a single 8 GB PC.                                                         |
| **Merged model per version**                                                                              | Ollama 0.40+ no longer loads LoRA add-ons. The 35 MB add-on stays the real artifact.                                                                                        | —                                                                                                                                          |

## Data model

| Table                     | Key fields                                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| customer                  | id, name, gpu_hours_quota, gpu_hours_used                                                                                                                                                      |
| app_user                  | id, customer_id, email, role (admin / analyst), access_groups, password_hash                                                                                                                   |
| dataset / dataset_version | id, customer_id, name / id, dataset_id, version, file_ids, example_count, summary, status                                                                                                      |
| source_file               | id, customer_id, file_name, sha256, mime_type, page_count, storage_uri, access_group, uploaded_by, status, summary, deleted                                                                    |
| passage                   | id, file_id, customer_id, access_group, page_start, page_end, section, sheet, rows, text, embedding (768)                                                                                      |
| training_example          | id, dataset_version_id, customer_id, kind, question, answer, quote, source_file_id, passage_id, page, origin, status, split, prompt, target                                                    |
| training_job              | id, customer_id, dataset_version_id, base_model, preset, settings, code_version, idempotency_key, status, progress, loss_history, logs, checkpoint_uri, gpu, cost_usd, started_at, finished_at |
| model_version             | id, customer_id, job_id, base_model, dataset_version_id, addon_uri, sha256, scores, status, published_by, published_at, override_reason                                                        |
| test_run                  | id, model_version_id, test_set_version, scores, example_answers                                                                                                                                |
| conversation / message    | id, user_id, customer_id, model_version_id / id, conversation_id, role, content, status, trace                                                                                                 |
| answer_source             | message_id, source_no, passage_id, quote, checked                                                                                                                                              |
| feedback                  | id, message_id, user_id, rating, reason, used_for_training                                                                                                                                     |
| audit_log                 | id, customer_id, user_id, action, target, detail                                                                                                                                               |

Schema in code: `packages/shared/src/db/schema/`.

## API

OpenAPI: `http://localhost:8000/docs` (Swagger UI) and `/docs/openapi.json`,
built from the single endpoint list `apps/api/src/docs/endpoints.ts`; a test
fails if a route is missing from it.

Sample (real reply, 23 Dec 2026, org01 analyst, model org01-esg-v3; long
quotes shortened with …):

```http
POST /api/conversations/c_57c1fc5e7a80/messages
Authorization: Bearer <token>
Content-Type: application/json

{ "question": "What were Pune Plant's Scope 2 emissions in April 2025 (location-based)?" }
```

```json
{
  "modelVersion": "org01-esg-v3",
  "requestId": "req_dfaa8c4c",
  "sources": [
    {
      "id": 1,
      "file": "Facility_Data_FY2025-26.xlsx",
      "fileSha256": "6049fec6d373",
      "page": null,
      "sheet": "Monthly_Data",
      "rows": "2",
      "quote": "facility_code: FAC-PUNE; month: 2025-04; electricity_kwh: 621960; diesel_litres: 5660; water_kl: 5330; waste_kg: 44720",
      "openUrl": "/api/files/f_0b20ade67caf/view?sheet=Monthly_Data&row=2",
      "checked": true
    },
    {
      "id": 2,
      "file": "emission_factors.csv",
      "fileSha256": "6cd3d742f52d",
      "page": null,
      "sheet": "sheet1",
      "rows": "3",
      "quote": "factor_code: GRID_ELEC; region: IN; year: 2025; value: 0.71; unit: kgCO2e/kWh; …",
      "openUrl": "/api/files/f_3dc689eaac73/view?sheet=sheet1&row=3",
      "checked": true
    }
  ],
  "helperCalls": [
    {
      "name": "computeEmissions",
      "inputs": {
        "amount": "621960",
        "unit": "kWh",
        "normalised": "621960 kWh",
        "factor": "emission_factors.csv row 3"
      },
      "output": {
        "kgCo2e": "441591.6",
        "tCo2e": "441.592",
        "formula": "621960 kWh x 0.71 kgCO2e/kWh = 441591.6 kgCO2e"
      }
    }
  ],
  "status": "answered",
  "answer": "Pune Plant (FAC-PUNE) used 621960 kWh in 2025-04 [1]. The GRID_ELEC factor for IN 2025 is 0.71 kgCO2e/kWh [2]. Emissions: 621960 kWh x 0.71 kgCO2e/kWh / 1000 = 441.592 tCO2e (calculated by code)."
}
```

Other replies: `not_found` ("I could not find this in the trained data."),
`needs_clarification` ("The factor table has GRID_ELEC for 2024 and 2025.
Which year?"), `refused` ("I can only help with ESG and your
organisation's documents."), `partial` (some sentences removed; listed in
`removedStatements`).
