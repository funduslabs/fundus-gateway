import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { ServerToolsPage } from "../interfaces/ServerToolsPage.ts";
import type { ToolRow } from "../interfaces/ToolRow.ts";
import { serversTool } from "../tables/serversTool.ts";
import { toolSortColumns } from "./toolSortColumns.ts";

/** Reads a page of the tools of a server of the transaction's tenant (keyset pagination). */
export async function listToolRows(
  transaction: TenantTransaction,
  input: ServerToolsPage,
): Promise<ToolRow[]> {
  const { after, orderBy } = sortConditionsOf(input, toolSortColumns, []);
  return transaction.database
    .select()
    .from(serversTool)
    .where(
      and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.serverId, input.serverId), after),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
