import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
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
): Promise<IResult<OperationResult, RequestError>> {
  const manages = await canManageVirtualServers(context);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(permissionMissingError([permissions.manageServers]));
  const resource = await withTenantTransaction(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId });
    const [found] = row === undefined ? [] : await virtualServerResourcesOf(transaction, [row]);
    return found === undefined ? err(notFoundError("The virtual server")) : ok(found);
  });
  if (!resource.isOk) return resource;
  return ok(createResourceResult({ status: 200, resource: resource.value }));
}
