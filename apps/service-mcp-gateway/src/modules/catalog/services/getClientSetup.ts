import { err, type IResult, ok } from "@fundusstack/core";
import { permissions, slug } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { tenantOriginOf } from "../../../shared/http/tenantOriginOf.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";
import { clientSetupResourceOf } from "../mappers/clientSetupResourceOf.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";

/**
 * `getClientSetup`: how MCP clients connect to a virtual server of the
 * catalog. Needs `mcp-gateway.use` (`403`). Visible exactly when the virtual server is in the
 * catalog; otherwise `404`. The MCP URL is at the tenant origin the
 * platform names as OAuth issuer (`tenantOriginOf`).
 */
export async function getClientSetup(
  context: RequestContext,
  headers: Headers,
  virtualServerId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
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
  const mcpUrl = new URL(`/api/${slug}/v1/mcp/${row.value.slug}`, origin).href;
  const result = createResourceResult({ status: 200, resource: clientSetupResourceOf(row.value, mcpUrl) });
  // Like the catalog: whether the virtual server is shown changes with its servers' status.
  return ok({ ...result, headers: { ...result.headers, "Cache-Control": "no-store" } });
}
