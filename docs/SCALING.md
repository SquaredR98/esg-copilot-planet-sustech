# Scaling

What runs today (one PC), what the load test showed, and how the same
design grows to the assignment's targets. Nothing here was run at the
target scale; the plan is built on the parts that already exist.

## 1. Today

| Part             | Runs as                               | Scale-relevant detail                                                                                                                        |
| ---------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| API (Express)    | 1 Node process                        | stateless (JWT), so any number of copies behind a load balancer                                                                              |
| Worker (pg-boss) | 1 Node process                        | jobs in Postgres: 3 retries with backoff, dead-letter queue `<name>-dead`, `singletonKey` so one file / one version is never processed twice |
| Trainer (Python) | 1 process on the GPU                  | takes the oldest queued job with `FOR UPDATE SKIP LOCKED`, so several GPU workers never take the same job                                    |
| Database         | Postgres 16 + pgvector                | 3,731 passages; HNSW index on embeddings, full-text index, customer tables indexed by `customer_id`                                          |
| Models           | Ollama on the same RTX 3060 Ti (8 GB) | one merged 1.6 GB model per version; training and chat take turns on the GPU                                                                 |

Already in place for growth: idempotency keys (uploads by sha256, training
starts by `Idempotency-Key` header), per-customer GPU-hour quota checked
before a job starts, rate limits per user (`RATE_LIMIT_PER_MINUTE`, 60) and
per customer (`CUSTOMER_RATE_LIMIT_PER_MINUTE`, 600) counted in Postgres so
every API copy shares them (`rate_limit_hit`, `middleware/pg-rate-store.ts`),
login limit (5 per minute per IP), and one request id through every log
line.

## 2. Load test

`loadtest/chat.k6.js`, run 23 Dec 2026 with k6 (Docker image
`grafana/k6`) against the dev API on the same PC as the GPU.

- **Load:** ramps 0 → 2 → 5 → 10 virtual users over 2 min 50 s. Each signs
  in as one of the 3 demo users, starts a conversation, asks one of 4
  questions (search + model, a domain question, a calculation, a factor
  lookup), waits 1 s, repeats.
- **Model:** org01 users on org01-esg-v3, org02 on base, both
  Qwen2.5-1.5B in Ollama.

| Result                                 | Value                          |
| -------------------------------------- | ------------------------------ |
| Questions answered                     | 210, **0 errors**              |
| Answer time p50 / p90 / p95 / max      | 0.87 s / 3.6 s / 5.1 s / 7.7 s |
| Threshold p95 < 10 s, errors < 1 %     | passed                         |
| Requests refused with 429 (rate limit) | 265                            |
| GPU use at peak                        | 100 %, 3.9 GB memory           |

**What broke first:**

1. **The rate limit**, by design (then per session, now per user): 3–4
   virtual users share one
   login, so each session sent more than 60 requests a minute. These are
   correct 429 replies, not failures.
2. **The single GPU.** Questions that need the model queue in Ollama one
   after another; with 10 users the GPU was at 100 % and waits grew from
   under 1 s to 5–8 s. Lookups and calculations (no model) stayed in
   milliseconds.

Not the API, not Postgres: both stayed in milliseconds for everything that
did not wait on the model.

## 3. Growing to the targets

| Target                                      | How                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1,000 customers, 1 M documents**          | Postgres with pgvector partitioned by `customer_id` (hash, e.g. 32 partitions); HNSW per partition. Every query already filters by customer, so it touches one partition. Beyond ~50 M passages: a dedicated vector store (Qdrant / pgvector on Citus) with the same customer + access-group filter. Files in S3 per customer prefix.                                                                                                                                                                       |
| **Document processing**                     | The pg-boss worker is stateless: run N copies (autoscale on queue depth). Retries, dead-letter queue and `singletonKey` idempotency are already there. Large PDFs: one job per page range. At very high volume: move the queue to SQS / Kafka with the same contract.                                                                                                                                                                                                                                       |
| **Chat: many users at once**                | Replace Ollama with **vLLM multi-LoRA**: one shared base per GPU, customer add-ons (35 MB each) loaded on demand and kept in an LRU cache. Continuous batching serves many questions at once instead of one after another, the bottleneck in the load test. Route each customer to a GPU that already has its add-on loaded. Autoscale on queue length and p95 time.                                                                                                                                        |
| **Streaming**                               | **Built:** `POST /api/conversations/:id/messages/stream` sends server-sent events: each answer sentence is checked as soon as the model finishes it and sent only if a passage backs it, then the whole checked answer (saved as usual). Measured 23 Dec: first sentence at 0.39 s, full answer at 0.96 s. Through a load balancer: turn off response buffering for this path.                                                                                                                              |
| **Training: 200 jobs a day on shared GPUs** | The `training_job` table is the queue; GPU workers claim jobs with `SKIP LOCKED`. Add priority (paid tier, waiting time) and per-customer concurrency to the claim query. Per-customer GPU-hour quotas already exist. Checkpoints every 50 steps let jobs run on cheaper interruptible (spot) GPUs: a stopped job restarts from its last checkpoint. 200 Standard jobs a day at 2–3 minutes each is under 10 GPU-hours; with real datasets (2,000–10,000 examples, ~1 h each on a 24 GB GPU) about 10 GPUs. |
| **Cost**                                    | The base model is shared; each customer adds 35 MB, not a 1.6 GB copy. Lookups and calculations bypass the model. Cache embeddings by passage hash.                                                                                                                                                                                                                                                                                                                                                         |
| **Monitoring**                              | Request id already on every log line, and in each chat answer. Add OpenTelemetry traces (search, model, checks), and metrics: p95 per step, not-found rate, cost per customer. Alerts on dead-letter queue size and GPU queue length.                                                                                                                                                                                                                                                                       |

## 4. Design for the parts not built yet

### Database for size

- **Connection pooling.** Today each Node process has a pool of 10
  connections (`packages/shared/src/db/index.ts`, `max: 10`). With many API
  and worker copies, put PgBouncer (transaction mode) in front of Postgres
  so hundreds of processes share about 100 server connections.
- **Read replicas.** Search, chat history and admin lists read from
  replicas. Writes (messages, audit log, uploads, jobs) and anything read
  right after a write (a file's processing status) go to the primary. The
  job queues (pg-boss, `SKIP LOCKED`) stay on the primary.
- **Partitioning by period.** Besides `passage` by customer (section 3),
  `message` and `audit_log` grow with time: range-partition them by month,
  so old months can be detached and archived without slowing new writes.
- **Cursor-based pagination.** Admin › Activity pages with
  `?before=<event id>` and Admin › Answers with `?before=<time>`
  (`admin/activity.repository.ts`, `admin/answers.repository.ts`). Every
  other long list moves to the same pattern, each with an index on
  `(customer_id, created_at)`, so page 1,000 costs the same as page 1.

### Caching

Nothing is cached today. The plan, in Redis:

| What                     | Key                                                                      | Cleared when                                          |
| ------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------- |
| Question embedding       | customer id + embedding model + normalised question                      | embedding model changes                               |
| Search results           | customer id + access groups + data generation + normalised question      | a file is added or deleted, or the library is updated |
| Full answer (no history) | customer id + access groups + model version + data generation + question | new model published, or data generation changes       |

- Every key starts with the customer id, so no lookup can return another
  customer's entry, and access groups are in the key so a Finance answer
  is never shown to an analyst.
- **Data generation** is a counter per customer, raised on every upload,
  deletion and library update. Raising it makes all older entries unused at
  once; they expire after 1 hour.
- Follow-up questions (with history) are not cached: the answer depends on
  the conversation.

### AI capacity

Already built: 60 s timeout, 2 retries with backoff, replies capped at
1,024 tokens with at most 4 citations of 300 characters (`ask-model.ts`,
`MODEL_REPLY_SCHEMA`), and an "AI unavailable" mode that shows the best
passages instead of an answer (`answer-question.ts`). It also covers
Ollama being down completely: the question can't be embedded, so
Postgres keyword search alone finds the passages (`searchByWords`).

- **Circuit breaker.** Per model server: after 5 timeouts or errors within
  30 s the breaker opens, and for the next 30 s chat goes straight to the
  "AI unavailable" mode instead of making each user wait 60 s × 3. Then one
  test request is let through; if it works, the breaker closes.
- **Second model.** If a customer's add-on cannot be loaded, answer with
  the shared base model (scored 0.820 vs 0.902 for v3) and show which model
  answered (every answer already carries its model version).
- **Per-customer limits.** Built: requests per minute per user (60) and
  per customer (600), shared by every API copy through Postgres, replying 429. Still to add: model tokens per day set by plan, and moving the
  counters to Redis when one Postgres row update per request becomes a cost
  at 200 requests a second.

### Source library updated without downtime

The library is the `shared` customer's passages; search adds them to every
customer's own (`visiblePassages` in `shared/db/search.ts`). Today search
filters on `deleted = false` only.

1. A new edition of a file is uploaded as a new `source_file` with status
   `processing`; the old one keeps answering.
2. Search also filters on `status = 'ready'`, so half-processed files are
   never seen.
3. When all new files are ready, one transaction marks the old edition
   deleted. Users see the switch at once, with no gap.
4. A new embedding model: write the new vectors to a second column, build
   its index with `CREATE INDEX CONCURRENTLY`, switch search, then drop
   the old column.

Trained models keep pointing at the dataset version they were trained on,
so a library update never changes what an existing model learned. Each
source card shows the file's sha256, so an old answer still shows which
edition it quoted.

### Cost per 1,000 requests (estimate)

Worked out from the load test, not measured per answer:

- Half the load-test questions needed the model (2 of the 4); lookups and
  calculations cost almost nothing.
- The GPU was at 100 % for about 170 s and produced about 105 model
  answers: roughly **1.6 GPU-seconds per model answer** with Ollama
  answering one at a time.
- 1,000 requests with half needing the model is about **13 GPU-minutes**:
  - on this PC (~200 W, same rate as TRAINING.md): about **0.005 USD**;
  - on a rented 24 GB GPU at ~0.40 USD/h: about **0.09 USD**;
  - with vLLM batching many answers at once, several times less (not
    measured here).
- For a hosted model priced per token: each model question sends about
  2,000 tokens (system prompt + 6 passages) and gets about 150 back, so
  1,000 requests ≈ 1 M input + 0.075 M output tokens at that price.

Biggest cost drivers:

1. **GPUs kept on for peaks.** 200 questions a second at peak means paying
   for capacity that sits idle at night; autoscaling and spot GPUs matter
   more than anything else.
2. **Prompt length.** Six passages per question is most of the tokens;
   fewer, better-ranked passages cut cost directly.
3. **Share of questions that reach the model.** Code answers numbers,
   and caching (above) answers repeats.
4. **Training** is small by comparison (about 0.02 USD per run on a rented
   GPU, TRAINING.md).

## 5. What I would do first

1. vLLM multi-LoRA instead of merged Ollama models (the measured bottleneck).
2. Auto-resume of failed training jobs from their checkpoint (today
   `--resume` exists in the script, but the trainer loop does not use it).
3. Partition `passage` by customer before the first large customer.
