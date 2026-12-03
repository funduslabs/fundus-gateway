import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";
import { serversServer } from "../tables/serversServer.ts";
import { serversTool } from "../tables/serversTool.ts";

/** One batch of the tenant purge: up to `limit` definition checks, tools, then servers of the transaction's tenant (ADR 0032 §5). */
export function purgeServerRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, {
    tables: [serversDefinitionCheck, serversTool, serversServer],
    limit,
  });
}
