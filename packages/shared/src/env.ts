/**
 * All settings come from environment variables. No secrets in code. Fails fast
 * on bad config.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// this file is packages/shared/src/env.ts -> three folders up
const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const Env = z.object({
  DATABASE_URL: z.string().default('postgres://esg:esg@localhost:5434/esg'),
  JWT_SECRET: z.string().min(16),
  // demo users' password, used only by the seed script (never in git)
  DEMO_PASSWORD: z.string().min(12).optional(),
  // 127.0.0.1 = only this machine; Docker sets 0.0.0.0 inside the container
  API_HOST: z.string().default('127.0.0.1'),
  API_PORT: z.coerce.number().default(8000),
  // Relative = from the repo root, so the API and the worker (which run in
  // different folders) read and write the same place.
  UPLOAD_DIR: z
    .string()
    .default('data/uploads')
    .transform((p) => path.resolve(REPO_ROOT, p)),
  MAX_UPLOAD_MB: z.coerce.number().default(50),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().default(60), // per user
  // all users of one customer together, so one customer can't crowd out
  // the others
  CUSTOMER_RATE_LIMIT_PER_MINUTE: z.coerce.number().default(600),
  // postgres = one count for every API copy; memory = per process (tests,
  // where each test app needs fresh counters)
  RATE_LIMIT_STORE: z.enum(['postgres', 'memory']).default('postgres'),
  MAX_QUESTION_CHARS: z.coerce.number().default(2000),

  OLLAMA_URL: z.string().default('http://localhost:11434'),
  BASE_MODEL: z.string().default('qwen2.5:1.5b-instruct'),
  BASE_MODEL_HF: z.string().default('Qwen/Qwen2.5-1.5B-Instruct'),
  GEN_MODEL: z.string().default('qwen3:4b-instruct'),
  EMBED_MODEL: z.string().default('nomic-embed-text'),
  EMBED_DIM: z.coerce.number().default(768),

  /**
   * The public ESG corpus belongs to this pseudo-customer: readable by all,
   * writable by none.
   */
  SHARED_CUSTOMER_ID: z.string().default('shared'),
});

export type Env = z.infer<typeof Env>;

let cached: Env | undefined;
export function env(): Env {
  cached ??= Env.parse(process.env);
  return cached;
}
