import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { lifecycleLicense } from "../tables/lifecycleLicense.ts";

/** Whether the tenant's license gave access when last read, locked until the transaction ends; `true` without a record. */
export async function findLicenseAccess(transaction: TenantTransaction): Promise<boolean> {
  const [row] = await transaction.database
    .select({ access: lifecycleLicense.access })
    .from(lifecycleLicense)
    .where(
      and(eq(lifecycleLicense.tenantId, transaction.tenantId), eq(lifecycleLicense.id, transaction.tenantId)),
    )
    .for("update");
  return row?.access ?? true;
}
