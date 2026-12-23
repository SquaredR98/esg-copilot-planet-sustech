// Tests read settings (JWT_SECRET, DATABASE_URL, DEMO_PASSWORD) from the
// repo's .env, like the dev server does.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { setupFiles: ['./src/test/load-env.ts'] },
});
