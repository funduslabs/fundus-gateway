import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { connectionResourceOf } from "../mappers/connectionResourceOf.ts";
import { findOwnConnectionListRow } from "../repositories/findOwnConnectionListRow.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `getConnection`: one of the caller's own connections with its strong
 * `ETag`, which `deleteConnection` needs. A connection that is missing, of
 * another person or of another tenant is `404`. Needs `mcp-gateway.use`
 * (`403`).
 */
export async function getConnection(context: RequestContext, connectionId: string): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.use));
  const principalId = context.caller.principal.id;
  const row = await withTenantTransactionThrowing(context, (transaction) =>
    findOwnConnectionListRow(transaction, { connectionId, principalId }),
  );
  if (row === undefined) throw fundusErrorOf(notFoundError("The connection"));
  return createResourceResult({ status: 200, resource: connectionResourceOf(row) });
}
