import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { VirtualServerRow } from "../../virtualServers/interfaces/VirtualServerRow.ts";
import { virtualServersServer } from "../../virtualServers/tables/virtualServersServer.ts";
import { hasCatalogTool } from "./catalogToolConditions.ts";

/** Finds a virtual server of the transaction's tenant that has at least one tool in the catalog. */
export async function findCatalogVirtualServer(
  transaction: TenantTransaction,
  virtualServerId: string,
): Promise<VirtualServerRow | undefined> {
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
