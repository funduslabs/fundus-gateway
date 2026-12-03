import { sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { licenseFollowingLockKey } from "../../../shared/database/licenseFollowingLockKey.ts";

/**
 * Serialises the `license.*` events of the transaction's tenant until it
 * ends, so the license each one reads from the platform and the state it
 * writes follow each other, also before the tenant's first license record;
 * new definition checks wait for it (`licenseFollowingLockKey`).
 */
export async function lockLicenseFollowing(transaction: TenantTransaction): Promise<void> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(${licenseFollowingLockKey(transaction.tenantId)})`,
  );
}
