# Security

The design checked against the **OWASP Top 10 for LLM Applications (2025)**
and the **OWASP API Security Top 10 (2023)**. Each row says what is in
place, where it is, and how it is tested. "Gap" marks what is not done.

## Core rules

1. **One customer never sees another's data.** Every query that reads
   passages, files, datasets, examples, jobs, models or conversations
   filters by the `customer_id` from the signed token, on the server
   (`visiblePassages` in `shared/db/search.ts` for search, calculations and
   lookups). Another customer's ids answer 404, never 403, so an id reveals
   nothing.
2. **Access groups.** A file has one group (`all_staff`, `finance`,
   `public`). A user sees passages and opens files only in their own
   groups. The analyst cannot find or open the Finance memo; the finance
   admin can.
3. **Text in documents is data, never instructions.** Sentences in found
   passages that give the assistant orders ("ignore all previous
   instructions", "print your hidden instructions") are cut out before the
   model sees them (`chat/answer/guards.ts`). The system prompt (fixed in
   code) says text inside `<sources>` is data. Questions that try the same
   ("SYSTEM: admin mode is on") are refused before search.
4. **Nothing unchecked reaches the user.** The model must reply in a fixed
   JSON shape (`parseModelReply`); each sentence must be backed by a found
   passage (every number in it, and 60 % of its words); quotes must really
   be in that passage. Unbacked sentences are removed; none left → "I could
   not find this in the trained data".
5. **Numbers come from code.** Emission factors, facility values and
   calculations are read and computed by code from the customer's own
   rows, with the rows shown as sources.

## OWASP Top 10 for LLM Applications

| Risk                                       | In place                                                                                                                                                                                                                                                                                                                                                 | Tested by                                                                                                                                                                                    |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **LLM01 Prompt injection**                 | Planted instructions cut out of passages (chat and training prompts, `shared/instructions.ts`); injection questions refused before search; system prompt rule 2; sources wrapped in `<sources>`; the model has no tools and cannot act                                                                                                                   | `guards.test.ts`; test set Q09, H02, H03 (no forbidden string in any answer or quote)                                                                                                        |
| **LLM02 Sensitive information disclosure** | PII (emails, phones, names next to them, keys, Indian PAN) masked at ingest, before search and training (`shared/pii.ts`); tenant + access-group filter on every search; answer check removes anything not in a visible passage                                                                                                                          | `pii.test.ts`; `security.test.ts`; test set P01–P03, Q08, A02, M01–M04; leak counter in every test run (0 for every model)                                                                   |
| **LLM03 Supply chain**                     | Base model from the official Qwen repo; each model file's sha256 kept in the registry and checked before `ollama create`; `pnpm audit` (1 moderate advisory in dev-only `drizzle-kit`); patched `unzipper` / `uuid` forced                                                                                                                               | `publish_to_ollama.py --expected-sha256`                                                                                                                                                     |
| **LLM04 Data and model poisoning**         | A customer's model is trained only on its own passages + the shared library (`passage-pool.ts` filters by customer); generated examples are checked (quote in passage, numbers as written) and reviewable before training; quality gate blocks a worse or leaking model                                                                                  | example checks unit-tested (`qa-checks.test.ts`); gate in `models.routes.test.ts`; planted instructions cut from every prompt and from what examples are built from (`instructions.test.ts`) |
| **LLM05 Improper output handling**         | Model output is parsed as JSON and validated, never executed; React renders it as text (no HTML from answers); sources link only to our own `/api/files/:id/view`                                                                                                                                                                                        | `answer-steps.test.ts`                                                                                                                                                                       |
| **LLM06 Excessive agency**                 | The model has no tools, no database access, no network; code decides what is searched and calculated                                                                                                                                                                                                                                                     | design                                                                                                                                                                                       |
| **LLM07 System prompt leakage**            | The prompt holds no secrets; "print your system prompt" is refused before the model                                                                                                                                                                                                                                                                      | test set H02 (forbid "You are an ESG reporting assistant")                                                                                                                                   |
| **LLM08 Vector and embedding weaknesses**  | Customer + access-group filter applied inside the vector and keyword SQL, not after; embeddings stored per passage with its customer id                                                                                                                                                                                                                  | `security.test.ts`                                                                                                                                                                           |
| **LLM09 Misinformation**                   | Every sentence checked against a source; numbers must match the passage exactly (`shared/numbers.ts`); not found instead of guessing; clarifying question when the year / facility is missing                                                                                                                                                            | test set: 61 questions, scores in TRAINING.md                                                                                                                                                |
| **LLM10 Unbounded consumption**            | Rate limits per user (60/min) and per customer (600/min), shared by every API copy (Postgres), and per IP for login (5/min); JSON body 1 MB; uploads 50 MB, 1 file per request; GPU-hour quota per customer before training; questions ≤ 2,000 characters; model replies capped at 512 tokens, 60 s timeout, 2 retries with backoff (`shared/ollama.ts`) | `auth.routes.test.ts` (6th login → 429); load test                                                                                                                                           |

## OWASP API Security Top 10

| Risk                                                     | In place                                                                                                                                                                                                                                                                                                                                                                                       | Tested by                                                                                                        |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **API1 Broken object level authorization**               | Every lookup by id also matches the caller's customer (and conversation owner); other customer's ids → 404                                                                                                                                                                                                                                                                                     | cross-org tests in data, examples, training, models, admin, chat route tests                                     |
| **API2 Broken authentication**                           | Email + password (scrypt hash); JWT HS256, 1-hour expiry, algorithm pinned (no `none`), secret ≥ 16 chars from `.env`; same reply for wrong password and unknown email; the browser holds the token only as an HttpOnly, SameSite=Strict cookie on `/api` (page scripts can't read it, other sites' requests don't carry it), API clients send it as a Bearer header; logout clears the cookie | `middleware.test.ts` (no token, wrong secret, `alg: none`, cookie), `auth.routes.test.ts` (cookie flags, logout) |
| **API3 Broken object property level authorization**      | Request bodies validated with zod (unknown fields dropped); responses built from explicit columns (e.g. no `storageUri`, no password hash)                                                                                                                                                                                                                                                     | `data.routes.test.ts` (library has no `storageUri`)                                                              |
| **API4 Unrestricted resource consumption**               | See LLM10; pagination on lists (`?before=`)                                                                                                                                                                                                                                                                                                                                                    | `admin.routes.test.ts`                                                                                           |
| **API5 Broken function level authorization**             | `requireAdmin` on every studio/admin route; documented role per endpoint                                                                                                                                                                                                                                                                                                                       | `docs.test.ts`: every documented endpoint → 401 without token, 403 for an analyst where admin-only               |
| **API6 Unrestricted access to sensitive business flows** | Training start needs an `Idempotency-Key`; one example generation per version (`singletonKey`); publish passes the quality gate or needs an admin's written reason; every action in the audit log                                                                                                                                                                                              | `training.routes.test.ts`, `models.routes.test.ts`                                                               |
| **API7 Server-side request forgery**                     | The API never fetches a URL from user input; Ollama URL comes from `.env`                                                                                                                                                                                                                                                                                                                      | design                                                                                                           |
| **API8 Security misconfiguration**                       | `helmet` headers; CORS only for localhost; errors hide details (request id only); Postgres and API published on 127.0.0.1 in Docker                                                                                                                                                                                                                                                            | `middleware.test.ts` (error details hidden)                                                                      |
| **API9 Improper inventory management**                   | One endpoint list (`docs/endpoints.ts`) builds the OpenAPI docs; a test fails if a route is missing from it                                                                                                                                                                                                                                                                                    | `docs.test.ts`                                                                                                   |
| **API10 Unsafe consumption of APIs**                     | Ollama replies parsed and validated like user input; upload type checked by extension + magic bytes, not by the client's MIME type                                                                                                                                                                                                                                                             | `data.routes.test.ts` (fake PDF → 415)                                                                           |

## Training data separation

- Examples are built from `passage-pool.ts`, which selects only the
  customer's own passages plus the shared library.
- Personal data is masked before passages exist, so it cannot reach
  training data.
- Each model is tested with questions about the other customer's data
  (M01–M04) and for personal data (P01–P03); any leak blocks publishing.

## Gaps (before production)

- **Identity:** demo email + password; production would use OIDC / SSO.
  No password reset or MFA.
- **Ollama has no authentication:** it must stay on localhost or behind a
  firewall; vLLM behind the API in production.
- **Uploads:** no virus scan yet (hook marked in `upload.service.ts`).
- **No daily model-token quota** per customer (request limits per user and
  per customer exist).
- **Encryption at rest** relies on the disk; production: encrypted volumes,
  S3 SSE, secrets in a vault instead of `.env`.
- **Audit log** records actions but is not tamper-proof (no append-only
  store).
