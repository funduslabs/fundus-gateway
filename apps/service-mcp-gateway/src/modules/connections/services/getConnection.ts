import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { connectionResourceOf } from "./connectionResourceOf.ts";
import { findOwnConnectionListRow } from "../repositories/findOwnConnectionListRow.ts";

/**
 * `getConnection`: one of the caller's own connections with its strong
 * `ETag`, which `deleteConnection` needs. A connection that is missing, of
 * another person or of another tenant is `404`. Needs `mcp-gateway.use`
 * (`403`).
 *
 * @param context - The request context of the person reading.
 * @param connectionId - The ID of the connection to read.
 * @returns A `200` with the `connections` resource.
 */
export async function getConnection(
  context: IRequestContext,
  connectionId: string,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const principalId = context.caller.principal.id;
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findOwnConnectionListRow(transaction, { connectionId, principalId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The connection"));
  return ok(createResourceResult({ status: 200, resource: connectionResourceOf(row.value) }));
}
