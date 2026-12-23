/**
 * What: the shared rate-limit store, against the test database: two store
 *   objects (= two API copies) count the same key together, and a counter
 *   starts again when its window is over.
 */
import { describe, expect, it } from 'vitest';
import { PgRateStore } from './pg-rate-store.js';

const copy = (windowMs: number) => {
  const s = new PgRateStore('test:');
  s.init({ windowMs } as Parameters<PgRateStore['init']>[0]);
  return s;
};

describe('PgRateStore', () => {
  it('two API copies share one count', async () => {
    const [a, b] = [copy(60_000), copy(60_000)];
    const key = `shared-${Date.now()}`;
    expect((await a.increment(key)).totalHits).toBe(1);
    expect((await b.increment(key)).totalHits).toBe(2);
    expect((await a.increment(key)).totalHits).toBe(3);
    await b.decrement(key);
    expect((await a.increment(key)).totalHits).toBe(3);
  });

  it('a new window starts again at 1', async () => {
    const s = copy(200);
    const key = `window-${Date.now()}`;
    await s.increment(key);
    expect((await s.increment(key)).totalHits).toBe(2);
    await new Promise((r) => setTimeout(r, 300));
    expect((await s.increment(key)).totalHits).toBe(1);
  });
});
