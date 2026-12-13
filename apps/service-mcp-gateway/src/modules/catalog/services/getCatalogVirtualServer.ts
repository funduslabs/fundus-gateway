import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";

/**
 * `getCatalogVirtualServer`: one virtual server of the catalog with all
 * its tools of approved servers and whether the caller can use each
 * (ADR 0014). Needs `mcp_gateway.use` (`403`). A virtual server that is missing, of another tenant or
 * without a tool in the catalog is `404`.
 */
export async function getCatalogVirtualServer(
  context: RequestContext,
  virtualServerId: string,
): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.use);
  const entry = await withTenantTransaction(context, async (transaction) => {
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
  if (resource === undefined) throw notFoundError("The virtual server");
  const result = createResourceResult({ status: 200, resource });
  return { ...result, headers: { ...result.headers, "Cache-Control": "no-store" } };
}
