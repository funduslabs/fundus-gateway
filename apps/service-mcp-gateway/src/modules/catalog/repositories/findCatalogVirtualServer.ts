import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";
import { hasCatalogTool } from "./hasCatalogTool.ts";

/** Finds a virtual server of the transaction's tenant that has at least one tool in the catalog. */
export async function findCatalogVirtualServer(
  transaction: ITenantTransaction,
  virtualServerId: string,
): Promise<IVirtualServerRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(virtualServersServer)
    .where(
      and(
        eq(virtualServersServer.tenantId, transaction.tenantId),
        eq(virtualServersServer.id, virtualServerId),
        hasCatalogTool(transaction),
      ),
    )
    .limit(1);
  return row;
}
