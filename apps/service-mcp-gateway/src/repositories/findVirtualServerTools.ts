import { and, asc, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IVirtualServerToolRow } from "../interfaces/IVirtualServerToolRow.ts";
import { virtualServersTool } from "../tables/virtualServersTool.ts";

/** The selected tools of virtual servers of the transaction's tenant, by exposed name. */
export async function findVirtualServerTools(
  transaction: ITenantTransaction,
  virtualServerIds: readonly string[],
): Promise<IVirtualServerToolRow[]> {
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
