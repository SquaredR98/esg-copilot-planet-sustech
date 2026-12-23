/**
 * What: the docs list (endpoints.ts) and the real app agree, and every
 *   endpoint is locked the way the docs say.
 *   1. each documented endpoint exists and, without a token, gets 401
 *      (admin ones: 403 for an analyst)
 *   2. each route registered in the app is in the docs list
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { as, ORG01_ANALYST } from '../test/tokens.js';
import { buildOpenApi } from './openapi.js';
import { ENDPOINTS } from './endpoints.js';

const app = createApp();
const concrete = (path: string) => path.replace(/:(\w+)/g, 'x_test');

describe('every documented endpoint is real and locked', () => {
  for (const ep of ENDPOINTS.filter((x) => x.who !== 'anyone')) {
    it(`no token -> 401: ${ep.method.toUpperCase()} ${ep.path}`, async () => {
      const r = await request(app)[ep.method](concrete(ep.path));
      expect(r.status).toBe(401);
    });
  }
  for (const ep of ENDPOINTS.filter((x) => x.who === 'admin')) {
    it(`analyst -> 403: ${ep.method.toUpperCase()} ${ep.path}`, async () => {
      const r = await request(app)
        [ep.method](concrete(ep.path))
        .set(as(ORG01_ANALYST));
      expect(r.status).toBe(403);
    });
  }
});

/** [method, path] of every route on the app's routers (Express 5). */
function registeredRoutes(): [string, string][] {
  type Layer = {
    route?: { path: string; methods: Record<string, boolean> };
    handle?: { stack?: Layer[] };
  };
  const out: [string, string][] = [];
  const walk = (stack: Layer[]) => {
    for (const l of stack) {
      if (l.route)
        for (const m of Object.keys(l.route.methods))
          out.push([m, l.route.path]);
      else if (l.handle?.stack) walk(l.handle.stack);
    }
  };
  walk((app as unknown as { router: { stack: Layer[] } }).router.stack);
  return out;
}

describe('every registered route is documented', () => {
  it('no route is missing from endpoints.ts', () => {
    const missing = registeredRoutes().filter(
      ([m, p]) =>
        p !== '/health' &&
        p !== '/openapi.json' &&
        !ENDPOINTS.some((e) => e.method === m && e.path.endsWith(p)),
    );
    expect(missing).toEqual([]);
  });

  it('the OpenAPI document uses {param} paths', () => {
    const doc = buildOpenApi();
    expect(Object.keys(doc.paths)).toContain('/api/datasets/{id}');
    const unique = new Set(ENDPOINTS.map((e) => e.path));
    expect(Object.keys(doc.paths)).toHaveLength(unique.size);
  });
});
