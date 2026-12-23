/**
 * What: SQL for login: find a user by email, with their organisation's name.
 * Called by: auth.service.ts.
 * Calls: Drizzle (tables app_user + customer).
 *
 * Example:
 *   findUserByEmail('admin@org01.test')
 *   -> { user: { id: 'u_3a53d5f3a867', customerId: 'org01', role: 'admin',
 *                accessGroups: ['all_staff', 'finance'],
 *                passwordHash: 'scrypt$…' },
 *        customerName: 'Northwind Components' }
 *   findUserByEmail('nobody@x.test') -> undefined
 */
import { eq } from 'drizzle-orm';
import { appUser, customer, db } from '@esg/shared/db';

export async function findUserByEmail(email: string) {
  const [row] = await db()
    .select({ user: appUser, customerName: customer.name })
    .from(appUser)
    .innerJoin(customer, eq(customer.id, appUser.customerId))
    .where(eq(appUser.email, email));
  return row;
}
