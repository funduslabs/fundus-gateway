import { and, asc, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IToolRow } from "../interfaces/IToolRow.ts";
import { serversTool } from "../tables/serversTool.ts";

/** Every stored tool of a server of the transaction's tenant, by name. */
export function findServerTools(transaction: ITenantTransaction, serverId: string): Promise<IToolRow[]> {
  return transaction.database
    .select()
    .from(serversTool)
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.serverId, serverId)))
    .orderBy(asc(serversTool.name));
}
