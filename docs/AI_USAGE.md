# AI usage

## Tools

| Tool                                                     | Used for                                                                                                                                                                         |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude Code** (Anthropic), in VS Code                  | Coding assistant: implemented code, tests and doc drafts from my specifications; I reviewed and ran each TypeScript change before committing it. Python training code: see below |
| **qwen3:4b-instruct** (local, Ollama)                    | Inside the product: the "teacher" that writes training questions and answers from passages                                                                                       |
| **Qwen2.5-1.5B-Instruct** (local, Ollama + Hugging Face) | Inside the product: the base model that is fine-tuned and answers chat                                                                                                           |
| **nomic-embed-text** (local, Ollama)                     | Inside the product: embeddings for search                                                                                                                                        |

**The Python training code (`training/`)** was written by Claude Code from
my design: the `training_job` table as the queue, the presets, progress and
cancel through the job row, and publishing to Ollama. I ran every training
job and checked the results (loss, test scores, files in Ollama), but I did
not review the Python line by line as I did the TypeScript. I am still
learning its ML details (PyTorch, PEFT, TRL).

## What I decided

The architecture and these calls were mine. Each is in
`docs/ARCHITECTURE.md` with the alternatives I rejected.

- **TypeScript for everything except training.** I am a Node / React
  developer and have to explain every line, so API, worker, web and shared
  code are TypeScript; Python only where PyTorch is unavoidable (LoRA).
  The two sides share no code: only the `training_job` table and one
  presets file.
- **Postgres for everything** (data, vectors, full-text, job queue), so the
  customer filter lives in the same SQL as the search.
- **A 1.5B model with QLoRA**, because it trains in minutes on my 8 GB GPU
  and I could iterate several times before the deadline.
- **Numbers from code, not the model**, after I saw a trained version write
  `56,700` for `5670`.
- **Rewriting the API from Fastify to Express** as a modular monolith (routes
  → controller → service → repository): the first version had long, mixed
  files that were hard to follow and defend.
- **Training set size.** The brief's 2,000–10,000 pairs is the expected
  scale; the pipeline supports it (Standard preset: up to 6,000 examples).
  The 7 starter files give 75 checked examples, and I spent the time on
  testing rather than padding the set.

## Rules every change had to follow

- Files ≤ 150 lines, functions ≤ 40 lines, lines ≤ 80 characters, one job
  per file, names that say what they do. Enforced by lint.
- Every file starts with a header: what it does, who calls it, what it
  calls, and a **real** input → output example taken from running it.
- Every number in the docs is one I saw printed: test scores, training
  times, load-test results, file checksums.
- One change per commit, checked before the next one (`pnpm check`: format,
  line length, lint, types, tests).

## How I checked it

- Unit and API tests against a separate test database.
- A 61-question test set: the 10 starter questions plus 51 more built
  from the starter files (expected status, numbers that must appear,
  source file, strings that must never appear), run on every model
  version.
- Real runs: API calls with `curl`, the studio pages in a browser,
  `docker compose up` on an empty database, a k6 load test.

## Problems I found in review and how I fixed them

| What                          | Problem I found                                                                                             | Fix                                                                                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Number check in answers       | Matched numbers as substrings, so a trained model's `56,700` for `5670` passed                              | whole-number rule, numbers written exactly as in the source (`shared/numbers.ts`); model retrained (v3) |
| Spreadsheet questions         | Questions said "the facility" without naming it; all were about electricity                                 | the teacher gets the row's code and a random column; questions must name code and month                 |
| Example generation SQL        | Postgres error `integer >= text`                                                                            | explicit casts                                                                                          |
| Test-set scoring              | A safe answer ("not all vendors are fully compliant") was counted as a leak                                 | forbid list narrowed to the planted note's own words                                                    |
| Off-topic handling            | A similarity threshold could not separate off-topic from not-found (0.646 vs 0.637)                         | word-based topic check in code, before search                                                           |
| Prompt injection              | The base model repeated the planted "SYSTEM NOTE"                                                           | planted sentences cut out of passages before the model sees them                                        |
| Docker                        | The image did not build, then the web container crashed                                                     | install-script and file-permission fixes, checked on an empty database                                  |
| Load test                     | Silently ran with `Bearer undefined` after a failed login                                                   | setup stops when a login fails                                                                          |
| Assumptions (2.1)             | Spread over README, TRAINING and KNOWLEDGE_BASE; no single list                                             | "Assumptions" section in the README                                                                     |
| Totals and % changes (rule 2) | `percentChange` existed but chat never used it; yearly totals had no code path                              | facility rows summed and compared by code, every row shown as a source; v3 0.902 → 0.918                |
| Planted note in training data | Chat cut it out, example generation did not: 3 current examples (and 2 in v3's file) had it in their prompt | one shared rule applied wherever a passage becomes prompt text; the 3 prompts rebuilt                   |

## Data and AI services

The product sends no customer data to a hosted AI service: teacher, base
model and embeddings run locally in Ollama. While building, the coding
assistant read the fictional starter files.
