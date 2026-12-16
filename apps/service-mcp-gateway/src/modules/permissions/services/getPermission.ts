import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { findGrant } from "../repositories/findGrant.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";

/**
 * `getPermission`: one grant of the tenant with its strong `ETag`. Without
 * `mcp-gateway.manage_servers` it is `403`, before the grant is looked up;
 * missing or of another tenant it is `404`.
 */
export async function getPermission(context: RequestContext, permissionId: string): Promise<OperationResult> {
  if (!(await canReadPermissions(context))) throw permissionMissingError([permissions.manageServers]);
  const row = await withTenantTransaction(context, (transaction) => findGrant(transaction, { permissionId }));
  if (row === undefined) throw notFoundError("The permission");
  return createResourceResult({ status: 200, resource: permissionResourceOf(row) });
}
