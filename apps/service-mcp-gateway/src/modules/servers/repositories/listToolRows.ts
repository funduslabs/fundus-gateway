import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IServerToolsPage } from "../interfaces/IServerToolsPage.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";
import { serversTool } from "../../../tables/serversTool.ts";
import { toolSortColumns } from "./toolSortColumns.ts";

/** Reads a page of the tools of a server of the transaction's tenant (keyset pagination). */
export async function listToolRows(
  transaction: ITenantTransaction,
  input: IServerToolsPage,
): Promise<IToolRow[]> {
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
