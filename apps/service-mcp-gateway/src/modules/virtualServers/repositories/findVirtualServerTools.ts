import { and, asc, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { VirtualServerToolRow } from "../interfaces/VirtualServerToolRow.ts";
import { virtualServersTool } from "../tables/virtualServersTool.ts";

/** The selected tools of virtual servers of the transaction's tenant, by exposed name. */
export async function findVirtualServerTools(
  transaction: TenantTransaction,
  virtualServerIds: readonly string[],
): Promise<VirtualServerToolRow[]> {
  if (virtualServerIds.length === 0) return [];
  return transaction.database
    .select()
    .from(virtualServersTool)
    .where(
      and(
        eq(virtualServersTool.tenantId, transaction.tenantId),
        inArray(virtualServersTool.virtualServerId, [...virtualServerIds]),
      ),
    )
    .orderBy(asc(virtualServersTool.exposedName));
}
