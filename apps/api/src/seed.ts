/**
 * Seed demo customers, users and the shared base model version.
 * Two customers so the isolation tests have something to isolate:
 *   org01: admin@org01.test (admin; all_staff + finance), analyst@org01.test
 *   (analyst; all_staff) org02: admin@org02.test (admin; all_staff)
 */
import { env } from '@esg/shared';
import { appUser, customer, db, modelVersion } from '@esg/shared/db';

const e = env();
await db()
  .insert(customer)
  .values([
    { id: e.SHARED_CUSTOMER_ID, name: 'Shared ESG corpus' },
    { id: 'org01', name: 'Org One' },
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
