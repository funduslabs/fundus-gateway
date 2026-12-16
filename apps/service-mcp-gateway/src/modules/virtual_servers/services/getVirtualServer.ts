import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/**
 * `getVirtualServer`: one virtual server of the tenant with its tools and
 * strong `ETag`. Without `mcp-gateway.manage_servers` it is `403`, before
 * the virtual server is looked up; missing or of another tenant it is
 * `404`.
 */
export async function getVirtualServer(
  context: RequestContext,
  virtualServerId: string,
): Promise<OperationResult> {
  if (!(await canManageVirtualServers(context))) throw permissionMissingError([permissions.manageServers]);
  const resource = await withTenantTransaction(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId });
    return row === undefined ? undefined : (await virtualServerResourcesOf(transaction, [row]))[0];
  });
  if (resource === undefined) throw notFoundError("The virtual server");
  return createResourceResult({ status: 200, resource });
}
