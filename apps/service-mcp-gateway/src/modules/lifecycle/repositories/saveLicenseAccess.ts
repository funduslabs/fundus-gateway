import { sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { lifecycleLicense } from "../tables/lifecycleLicense.ts";

/** Records whether the tenant's license gives access, as just read. */
export async function saveLicenseAccess(transaction: TenantTransaction, access: boolean): Promise<void> {
  await transaction.database
    .insert(lifecycleLicense)
    .values({ tenantId: transaction.tenantId, id: transaction.tenantId, access })
    .onConflictDoUpdate({
      target: [lifecycleLicense.tenantId, lifecycleLicense.id],
      set: { access, checkedAt: sql`now()` },
    });
}
