import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { eventPrefix } from "@funduslabs/mcp-gateway-contracts";
import type { OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { deleteConnectionRow } from "../repositories/deleteConnectionRow.ts";
import { findOwnConnection } from "../repositories/findOwnConnection.ts";
import { connectionActorOf } from "./connectionActorOf.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/**
 * `deleteConnection`: the caller revokes one of their own connections
 * ("My connections", FUN-109). Under the connection's row lock, so a
 * renewal running now finishes first and the newest grant is the one
 * revoked, the gateway asks the target to revoke the grant where it offers
 * revocation (RFC 7009 through `@funduslabs/secrets`), then deletes the
 * encrypted tokens and emits `mcp_gateway.connection_revoked` naming the
 * person by pseudonym, in one transaction. The tokens are deleted even when
 * the target refuses or does not answer. The person's next call to the
 * server is refused with the link to connect again (`-31004`). A connection
 * that is missing, of another person or of another tenant is `404`.
 * Needs `mcp_gateway.use` (`403`).
 */
export async function deleteConnection(
  context: RequestContext,
  connectionId: string,
): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.use);
  const principalId = context.caller.principal.id;
  const revoked = await withTenantTransaction(context, async (transaction) => {
    const row = await findOwnConnection(transaction, { connectionId, principalId, lock: true });
    if (row === undefined) return false;
    const atTarget = await revokeAtTarget(context, { transaction, row });
    context.logger.info("connection revoked", { serverId: row.serverId, atTarget });
    await deleteConnectionRow(transaction, row.id);
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: `${eventPrefix}.connection_revoked`,
      actor: await connectionActorOf(context, transaction),
      data: { serverId: row.serverId },
    });
    return true;
  });
  if (!revoked) throw notFoundError("The connection");
  return { status: 204 };
}
