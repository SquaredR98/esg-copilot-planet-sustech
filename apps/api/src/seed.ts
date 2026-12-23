/**
 * Seed demo customers, users and the shared base model version.
 * Two customers so the isolation tests have something to isolate:
 *   org01: admin@org01.test (admin; all_staff + finance), analyst@org01.test
 *   (analyst; all_staff) org02: admin@org02.test (admin; all_staff)
 */
import { eq } from 'drizzle-orm';
import { env } from '@esg/shared';
import { appUser, customer, db, modelVersion } from '@esg/shared/db';
import { hashPassword } from '@esg/shared/password';

const e = env();
await db()
  .insert(customer)
  .values([
    { id: e.SHARED_CUSTOMER_ID, name: 'Shared ESG corpus' },
    { id: 'org01', name: 'Northwind Components' },
    { id: 'org02', name: 'Org Two' },
  ])
  .onConflictDoNothing();

await db()
  .insert(appUser)
  .values([
    {
      email: 'admin@org01.test',
      customerId: 'org01',
      role: 'admin',
      accessGroups: ['all_staff', 'finance'],
    },
    {
      email: 'analyst@org01.test',
      customerId: 'org01',
      role: 'analyst',
      accessGroups: ['all_staff'],
    },
    {
      email: 'admin@org02.test',
      customerId: 'org02',
      role: 'admin',
      accessGroups: ['all_staff'],
    },
  ])
  .onConflictDoNothing();

// Demo passwords: from .env only, stored as scrypt hashes (one salt each)
const DEMO_EMAILS = [
  'admin@org01.test',
  'analyst@org01.test',
  'admin@org02.test',
];
if (e.DEMO_PASSWORD) {
  for (const email of DEMO_EMAILS)
    await db()
      .update(appUser)
      .set({ passwordHash: await hashPassword(e.DEMO_PASSWORD) })
      .where(eq(appUser.email, email));
} else {
  console.warn('DEMO_PASSWORD not set: demo users have no password');
}

await db()
  .insert(modelVersion)
  .values({
    id: 'base',
    customerId: e.SHARED_CUSTOMER_ID,
    baseModel: e.BASE_MODEL,
    status: 'published',
    publishedAt: new Date(),
  })
  .onConflictDoNothing();

console.log('seeded');
process.exit(0);
