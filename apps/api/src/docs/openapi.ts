/**
 * What: builds the OpenAPI document (what Swagger at /docs shows) from
 *   endpoints.ts, and serves it.
 * Called by: app.ts (`app.use('/docs', …docsRouter())`).
 * Calls: swagger-ui-express, zod's toJSONSchema (via endpoints.ts).
 *
 * Example:
 *   GET /docs            -> the Swagger page (try requests with "Authorize")
 *   GET /docs/openapi.json -> { openapi: '3.1.0', paths: {
 *     '/api/datasets/{id}': { get: { tags: ['datasets'], … } }, … } }
 */
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { type Endpoint, ENDPOINTS, jsonSchemaOf } from './endpoints.js';

const WHO = {
  anyone: 'No sign-in needed.',
  'signed-in': 'Any signed-in user.',
  admin: 'Admins only (403 for analysts).',
};

function operationOf(ep: Endpoint) {
  const params = [...ep.path.matchAll(/:(\w+)/g)].map((m) => ({
    name: m[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  const query = ep.query ? queryParams(ep.query) : [];
  return {
    tags: [ep.tag],
    summary: ep.summary,
    description: WHO[ep.who],
    security: ep.who === 'anyone' ? [] : [{ bearer: [] }],
    parameters: [...params, ...query],
    ...(ep.body && { requestBody: jsonBody(ep.body) }),
    ...(ep.upload && { requestBody: UPLOAD_BODY }),
    responses: { 200: { description: 'OK' } },
  };
}

function queryParams(schema: NonNullable<Endpoint['query']>) {
  const s = jsonSchemaOf(schema) as {
    properties?: Record<string, object>;
    required?: string[];
  };
  return Object.entries(s.properties ?? {}).map(([name, schemaOf]) => ({
    name,
    in: 'query',
    required: s.required?.includes(name) ?? false,
    schema: schemaOf,
  }));
}

const jsonBody = (schema: NonNullable<Endpoint['body']>) => ({
  required: true,
  content: { 'application/json': { schema: jsonSchemaOf(schema) } },
});

const UPLOAD_BODY = {
  required: true,
  content: {
    'multipart/form-data': {
      schema: {
        type: 'object',
        properties: {
          file: { type: 'string', format: 'binary' },
          // data files only (pairs files ignore it)
          accessGroup: { type: 'string', example: 'all_staff' },
        },
        required: ['file'],
      },
    },
  },
};

export function buildOpenApi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const ep of ENDPOINTS) {
    const key = ep.path.replace(/:(\w+)/g, '{$1}');
    paths[key] = { ...paths[key], [ep.method]: operationOf(ep) };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'ESG Knowledge Copilot API', version: '0.2.0' },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
    },
    paths,
  };
}

export function docsRouter(): Router {
  const doc = buildOpenApi();
  const r = Router();
  r.get('/openapi.json', (_req, res) => {
    res.json(doc);
  });
  r.use('/', swaggerUi.serve, swaggerUi.setup(doc));
  return r;
}
