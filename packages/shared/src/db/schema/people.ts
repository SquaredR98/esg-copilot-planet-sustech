/**
 * What: who uses the app. A customer is one organisation (a tenant);
 *   every other table carries its customer_id, and every query filters on it.
 *
 * Real rows (23 Dec): customers 'shared' (the public ESG library), 'org01'
 *   (Northwind Components), 'org02' (Org Two); users admin@org01.test
 *   (admin; groups all_staff + finance), analyst@org01.test (analyst;
 *   all_staff), admin@org02.test. accessGroups decide which files a user
 *   can search.
 */
import { doublePrecision, jsonb, pgTable, text } from 'drizzle-orm/pg-core';
import { createdAt, id } from './columns.js';

export const customer = pgTable('customer', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  gpuHoursQuota: doublePrecision('gpu_hours_quota').default(5).notNull(),
  gpuHoursUsed: doublePrecision('gpu_hours_used').default(0).notNull(),
  createdAt: createdAt(),
});

export const appUser = pgTable('app_user', {
  id: text('id').primaryKey().$defaultFn(id('u')),
  customerId: text('customer_id')
    .notNull()
    .references(() => customer.id),
  email: text('email').notNull().unique(),
  role: text('role', { enum: ['admin', 'analyst'] }).notNull(),
  accessGroups: jsonb('access_groups')
    .$type<string[]>()
    .default(['all_staff'])
    .notNull(),
  // scrypt hash (packages/shared/src/password.ts); null = can't log in with a
  // password (e.g. a future OIDC-only user)
  passwordHash: text('password_hash'),
  createdAt: createdAt(),
});
