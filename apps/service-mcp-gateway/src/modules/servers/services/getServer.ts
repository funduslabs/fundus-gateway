import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/**
 * `getServer`: one server of the tenant with its strong `ETag`. Without a
 * console permission it is `403`, before the server is looked up; missing
 * or of another tenant it is `404`.
 */
export async function getServer(context: RequestContext, serverId: string): Promise<OperationResult> {
  if (!(await canReadServers(context)))
    throw permissionMissingError([
      permissions.manageServers,
      permissions.approveServers,
      permissions.useKillSwitch,
    ]);
  const row = await withTenantTransaction(context, (transaction) => findServer(transaction, { serverId }));
  if (row === undefined) throw notFoundError("The server");
  return createResourceResult({ status: 200, resource: serverResourceOf(row) });
}
