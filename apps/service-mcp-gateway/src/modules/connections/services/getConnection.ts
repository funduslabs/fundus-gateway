import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { connectionResourceOf } from "../mappers/connectionResourceOf.ts";
import { findOwnConnectionListRow } from "../repositories/findOwnConnectionListRow.ts";

/**
 * `getConnection`: one of the caller's own connections with its strong
 * `ETag`, which `deleteConnection` needs. A connection that is missing, of
 * another person or of another tenant is `404`. Needs `mcp-gateway.use`
 * (`403`).
 */
export async function getConnection(
  context: RequestContext,
  connectionId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
  if (!permitted.isOk) return permitted;
  const principalId = context.caller.principal.id;
  const row = await withTenantTransaction(context, async (transaction) =>
    ok(await findOwnConnectionListRow(transaction, { connectionId, principalId })),
  );
  if (!row.isOk) return row;
  if (row.value === undefined) return err(notFoundError("The connection"));
  return ok(createResourceResult({ status: 200, resource: connectionResourceOf(row.value) }));
}
