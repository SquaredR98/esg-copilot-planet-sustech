import { env } from '@esg/shared';
import { buildApp } from './app.js';

const app = await buildApp();
await app.listen({ port: env().API_PORT, host: env().API_HOST });
