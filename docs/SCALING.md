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
before a job starts, per-session rate limit (`RATE_LIMIT_PER_MINUTE`, 60),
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

1. **The per-session rate limit**, by design: 3–4 virtual users share one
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
| **Streaming**                               | Server-sent events from the API; the answer check runs per sentence, so checked sentences can be sent as they pass (not built yet).                                                                                                                                                                                                                                                                                                                                                                         |
| **Training: 200 jobs a day on shared GPUs** | The `training_job` table is the queue; GPU workers claim jobs with `SKIP LOCKED`. Add priority (paid tier, waiting time) and per-customer concurrency to the claim query. Per-customer GPU-hour quotas already exist. Checkpoints every 50 steps let jobs run on cheaper interruptible (spot) GPUs: a stopped job restarts from its last checkpoint. 200 Standard jobs a day at 2–3 minutes each is under 10 GPU-hours; with real datasets (2,000–10,000 examples, ~1 h each on a 24 GB GPU) about 10 GPUs. |
| **Cost**                                    | The base model is shared; each customer adds 35 MB, not a 1.6 GB copy. Lookups and calculations bypass the model. Cache embeddings by passage hash.                                                                                                                                                                                                                                                                                                                                                         |
| **Monitoring**                              | Request id already on every log line, and in each chat answer. Add OpenTelemetry traces (search, model, checks), and metrics: p95 per step, not-found rate, cost per customer. Alerts on dead-letter queue size and GPU queue length.                                                                                                                                                                                                                                                                       |

## 4. What I would do first

1. vLLM multi-LoRA instead of merged Ollama models (the measured bottleneck).
2. Streaming answers.
3. Auto-resume of failed training jobs from their checkpoint (today
   `--resume` exists in the script, but the trainer loop does not use it).
4. Partition `passage` by customer before the first large customer.
