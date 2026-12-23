import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../env.js';
import * as schema from './schema.js';

export * from './schema.js';
export { schema };

let _db: ReturnType<typeof create> | undefined;

function create() {
  const sql = postgres(env().DATABASE_URL, { max: 10 });
  return drizzle(sql, { schema });
}

export function db() {
  _db ??= create();
  return _db;
}

export type DB = ReturnType<typeof db>;
export * from './versions.js';
export * from './search.js';
