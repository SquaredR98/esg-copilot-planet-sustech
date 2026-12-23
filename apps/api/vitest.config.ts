// global-setup.ts rebuilds the esg_test database once per run; load-env.ts
// points every test file at it (never at the real demo database).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./src/test/global-setup.ts'],
    setupFiles: ['./src/test/load-env.ts'],
  },
});
