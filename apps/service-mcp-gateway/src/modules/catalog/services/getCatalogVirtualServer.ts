import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";

/**
 * `getCatalogVirtualServer`: one virtual server of the catalog with all
 * its tools of approved servers and whether the caller can use each. Needs `mcp-gateway.use` (`403`). A virtual server that is missing, of another tenant or
 * without a tool in the catalog is `404`.
 */
export async function getCatalogVirtualServer(
  context: RequestContext,
  virtualServerId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
  if (!permitted.isOk) return permitted;
  const entry = await withTenantTransaction(context, async (transaction) => {
    const row = await findCatalogVirtualServer(transaction, virtualServerId);
    if (row === undefined) return err(notFoundError("The virtual server"));
    return ok({
      row,
      tools: await findCatalogTools(transaction, {
        virtualServerIds: [row.id],
        search: undefined,
        staleAfterMs: 2 * context.config.definitionChecks.interval,
      }),
    });
  });
  if (!entry.isOk) return entry;
  const resources = await catalogResourcesOf(context, [entry.value]);
  if (!resources.isOk) return resources;
  const [resource] = resources.value;
  if (resource === undefined) return err(notFoundError("The virtual server"));
  const result = createResourceResult({ status: 200, resource });
  return ok({ ...result, headers: { ...result.headers, "Cache-Control": "no-store" } });
}
