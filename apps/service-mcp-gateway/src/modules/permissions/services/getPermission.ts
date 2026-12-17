import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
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
export async function getPermission(
  context: RequestContext,
  permissionId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const readable = await canReadPermissions(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.manageServers]));
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findGrant(transaction, { permissionId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The permission"));
  return ok(createResourceResult({ status: 200, resource: permissionResourceOf(row.value) }));
}
