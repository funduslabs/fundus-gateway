import { and, eq, exists, sql, type SQL } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { serversTool } from "../../../tables/serversTool.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";
import { catalogToolJoin } from "./catalogToolJoin.ts";
import { catalogToolCondition } from "./catalogToolCondition.ts";

/** Whether the virtual server of the outer query has a catalog tool that meets `condition`. */
export function hasCatalogTool(transaction: ITenantTransaction, condition?: SQL): SQL {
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
