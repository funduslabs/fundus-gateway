import { and, asc, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ToolRow } from "../interfaces/ToolRow.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Every stored tool of a server of the transaction's tenant, by name. */
export function findServerTools(transaction: TenantTransaction, serverId: string): Promise<ToolRow[]> {
  return transaction.database
    .select()
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.serverId, serverId)))
    .orderBy(asc(serversTool.name));
}
