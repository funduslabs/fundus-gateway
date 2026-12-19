import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversDefinitionCheck } from "../../../tables/serversDefinitionCheck.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { serversTool } from "../../../tables/serversTool.ts";

/** One batch of the tenant purge: up to `limit` definition checks, tools, then servers of the transaction's tenant. */
export function purgeServerRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, {
    tables: [serversDefinitionCheck, serversTool, serversServer],
    limit,
  });
}
