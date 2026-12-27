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
import { permissionResourceOf } from "./permissionResourceOf.ts";
import { findGrant } from "../../../repositories/findGrant.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `getPermission`: one grant of the tenant with its strong `ETag`. Without
 * `mcp-gateway.manage_servers` it is `403`, before the grant is looked up;
 * missing or of another tenant it is `404`.
 *
 * @param context - The request's context.
 * @param permissionId - The ID of the grant to read.
 * @returns The `200` answer with the grant's resource, or the `403`, `404` or other request error.
 */
export async function getPermission(
  context: IRequestContext,
  permissionId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadPermissions(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.manageServers]));
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findGrant(transaction, { permissionId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The permission"));
  return ok(createResourceResult({ status: 200, resource: permissionResourceOf(row.value) }));
}
