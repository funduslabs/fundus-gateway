import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findVirtualServer } from "../repositories/findVirtualServer.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "../../../services/virtualServerResourcesOf.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `getVirtualServer`: one virtual server of the tenant with its tools and
 * strong `ETag`. Without `mcp-gateway.manage_servers` it is `403`, before
 * the virtual server is looked up; missing or of another tenant it is
 * `404`.
 *
 * @param context - The request's context.
 * @param virtualServerId - The ID of the virtual server to read.
 * @returns The `200` answer with the virtual server's resource, or the `403`, `404` or other request error.
 */
export async function getVirtualServer(
  context: IRequestContext,
  virtualServerId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const manages = await canManageVirtualServers(context);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(permissionMissingError([PERMISSIONS.manageServers]));
  const resource = await withTenantTransaction(context, async (transaction) => {
    const row = await findVirtualServer(transaction, { virtualServerId });
    const [found] = row === undefined ? [] : await virtualServerResourcesOf(transaction, [row]);
    return found === undefined ? err(notFoundError("The virtual server")) : ok(found);
  });
  if (!resource.isOk) return resource;
  return ok(createResourceResult({ status: 200, resource: resource.value }));
}
