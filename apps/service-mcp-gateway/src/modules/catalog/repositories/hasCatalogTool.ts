import { and, eq, exists, sql, type SQL } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { virtualServersServer } from "../../virtualServers/tables/virtualServersServer.ts";
import { virtualServersTool } from "../../virtualServers/tables/virtualServersTool.ts";
import { catalogToolJoin } from "./catalogToolJoin.ts";
import { catalogToolCondition } from "./catalogToolCondition.ts";

/** Whether the virtual server of the outer query has a catalog tool that meets `condition`. */
export function hasCatalogTool(transaction: TenantTransaction, condition?: SQL): SQL {
  return exists(
    transaction.database
      .select({ one: sql`1` })
      .from(virtualServersTool)
      .innerJoin(serversTool, catalogToolJoin.tool)
      .innerJoin(serversServer, catalogToolJoin.server)
      .where(
        and(
          eq(virtualServersTool.tenantId, virtualServersServer.tenantId),
          eq(virtualServersTool.virtualServerId, virtualServersServer.id),
          catalogToolCondition,
          condition,
        ),
      ),
  );
}
