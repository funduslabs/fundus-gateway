import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `getCatalogVirtualServer`: one virtual server of the catalog with all
 * its tools of approved servers and whether the caller can use each. Needs `mcp-gateway.use` (`403`). A virtual server that is missing, of another tenant or
 * without a tool in the catalog is `404`.
 */
export async function getCatalogVirtualServer(
  context: RequestContext,
  virtualServerId: string,
): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.use));
  const entry = await withTenantTransactionThrowing(context, async (transaction) => {
    const row = await findCatalogVirtualServer(transaction, virtualServerId);
    if (row === undefined) return undefined;
    return {
      row,
      tools: await findCatalogTools(transaction, {
        virtualServerIds: [row.id],
        search: undefined,
        staleAfterMs: 2 * context.config.definitionChecks.interval,
      }),
    };
  });
  const [resource] = entry === undefined ? [] : await catalogResourcesOf(context, [entry]);
  if (resource === undefined) throw fundusErrorOf(notFoundError("The virtual server"));
  const result = createResourceResult({ status: 200, resource });
  return { ...result, headers: { ...result.headers, "Cache-Control": "no-store" } };
}
