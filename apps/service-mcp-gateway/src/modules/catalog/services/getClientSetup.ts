import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS, SLUG } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { tenantOriginOf } from "../../../services/tenantOriginOf.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { clientSetupResourceOf } from "./clientSetupResourceOf.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";

/**
 * `getClientSetup`: how MCP clients connect to a virtual server of the
 * catalog. Needs `mcp-gateway.use` (`403`). Visible exactly when the virtual server is in the
 * catalog; otherwise `404`. The MCP URL is at the tenant origin the
 * platform names as OAuth issuer (`tenantOriginOf`).
 *
 * @param context - The request's context with the caller and tenant.
 * @param headers - The request's headers, with the tenant origin the platform proxy forwards.
 * @param virtualServerId - The ID of the virtual server.
 * @returns A `200` with the resource, the `403` or `404` error, or an internal error without a tenant origin.
 */
export async function getClientSetup(
  context: IRequestContext,
  headers: Headers,
  virtualServerId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const row = await withTenantTransaction(context, async (transaction) => {
    const found = await findCatalogVirtualServer(transaction, virtualServerId);
    return found === undefined ? err(notFoundError("The virtual server")) : ok(found);
  });
  if (!row.isOk) return row;
  const origin = tenantOriginOf(headers);
  // The platform proxy always forwards the tenant origin; without it the gateway was reached around it.
  if (origin === undefined) {
    return err(
      requestErrorOf(new Error("The request has no tenant origin (X-Forwarded-Proto, X-Forwarded-Host).")),
    );
  }
  const mcpUrl = new URL(`/api/${SLUG}/v1/mcp/${row.value.slug}`, origin).href;
  const result = createResourceResult({ status: 200, resource: clientSetupResourceOf(row.value, mcpUrl) });
  // Like the catalog: whether the virtual server is shown changes with its servers' status.
  return ok({ ...result, headers: { ...result.headers, "Cache-Control": "no-store" } });
}
