import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";

/**
 * `getCatalogVirtualServer`: one virtual server of the catalog with all
 * its tools of approved servers and whether the caller can use each. Needs `mcp-gateway.use` (`403`). A virtual server that is missing, of another tenant or
 * without a tool in the catalog is `404`.
 *
 * @param context - The request's context with the caller, tenant, configuration and templates.
 * @param virtualServerId - The ID of the virtual server.
 * @returns A `200` with the resource and `Cache-Control: no-store`, or the `403` or `404` error.
 */
export async function getCatalogVirtualServer(
  context: IRequestContext,
  virtualServerId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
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
