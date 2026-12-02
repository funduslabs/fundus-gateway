import { slug } from "@funduslabs/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { forwardedOriginOf } from "../../../shared/http/forwardedOriginOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { clientSetupResourceOf } from "../mappers/clientSetupResourceOf.ts";
import { findCatalogVirtualServer } from "../repositories/findCatalogVirtualServer.ts";

/**
 * `getClientSetup`: how MCP clients connect to a virtual server of the
 * catalog (ADR 0020 §1). Visible exactly when the virtual server is in the
 * catalog; otherwise `404`. The MCP URL is built from the tenant origin
 * the platform proxy forwarded the request from.
 */
export async function getClientSetup(
  context: RequestContext,
  headers: Headers,
  virtualServerId: string,
): Promise<OperationResult> {
  const row = await withTenantTransaction(context, (transaction) =>
    findCatalogVirtualServer(transaction, virtualServerId),
  );
  if (row === undefined) throw notFoundError("The virtual server");
  const origin = forwardedOriginOf(headers);
  // The platform proxy always sets both headers; without them the gateway was reached around it.
  if (origin === undefined)
    throw new Error("The request has no tenant origin (X-Forwarded-Proto, X-Forwarded-Host).");
  const mcpUrl = new URL(`/api/${slug}/mcp/${row.slug}`, origin).href;
  const result = createResourceResult({ status: 200, resource: clientSetupResourceOf(row, mcpUrl) });
  // Like the catalog: whether the virtual server is shown changes with its servers' status.
  return { ...result, headers: { ...result.headers, "Cache-Control": "no-store" } };
}
