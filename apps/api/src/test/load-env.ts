/** Loads ../../.env into process.env before tests (Node 22 built-in). */
try {
  process.loadEnvFile('../../.env');
} catch {
  // no .env (e.g. CI sets the variables itself)
}
