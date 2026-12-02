import { createResourceResult, type OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { findGrant } from "../repositories/findGrant.ts";
import { canReadPermissions } from "./canReadPermissions.ts";

/**
 * `getPermission`: one grant of the tenant with its strong `ETag`. Missing,
 * of another tenant or without `mcp_gateway.manage_servers` it is `404`.
 */
export async function getPermission(context: RequestContext, permissionId: string): Promise<OperationResult> {
  if (!(await canReadPermissions(context))) throw notFoundError("The permission");
  const row = await withTenantTransaction(context, (transaction) => findGrant(transaction, { permissionId }));
  if (row === undefined) throw notFoundError("The permission");
  return createResourceResult({ status: 200, resource: permissionResourceOf(row) });
}
