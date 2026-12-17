import { FundusError } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { checkIfMatch, computeEtag, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { deleteConnectionRow } from "../repositories/deleteConnectionRow.ts";
import { findOwnConnection } from "../repositories/findOwnConnection.ts";
import { findOwnConnectionListRow } from "../repositories/findOwnConnectionListRow.ts";
import { connectionResourceOf } from "../mappers/connectionResourceOf.ts";
import { connectionActorOf } from "./connectionActorOf.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `deleteConnection`: the caller revokes one of their own connections
 * ("My connections", FUN-109). Under the connection's row lock, so a
 * renewal running now finishes first and the newest grant is the one
 * revoked, the gateway asks the target to revoke the grant where it offers
 * revocation (RFC 7009 through `@fundusstack/secrets`), then deletes the
 * encrypted tokens and emits `mcp-gateway.connection.revoked` naming the
 * person by pseudonym, in one transaction. The tokens are deleted even when
 * the target refuses or does not answer. The person's next call to the
 * server is refused with the link to connect again (`-31004`). A connection
 * that is missing, of another person or of another tenant is `404`.
 * `If-Match` must be the strong `ETag` of the connection as
 * `getConnection` shows it (`428` without one, after the permission check),
 * checked under the lock (`412` otherwise).
 * Needs `mcp-gateway.use` (`403`).
 */
export async function deleteConnection(
  context: RequestContext,
  input: { readonly connectionId: string; readonly ifMatch: string | undefined },
): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.use));
  const { connectionId } = input;
  const ifMatch = input.ifMatch?.trim();
  if (ifMatch === undefined || ifMatch === "") {
    throw new FundusError("precondition_required", "If-Match is required.", {
      status: 428,
      details: { source: { header: "If-Match" } },
    });
  }
  const principalId = context.caller.principal.id;
  const revoked = await withTenantTransactionThrowing(context, async (transaction) => {
    const row = await findOwnConnection(transaction, { connectionId, principalId, lock: true });
    if (row === undefined) return false;
    const current = await findOwnConnectionListRow(transaction, { connectionId, principalId });
    if (current === undefined) return false;
    orHttpError(checkIfMatch({ ifMatch, currentEtag: computeEtag(connectionResourceOf(current)) }));
    const atTarget = await revokeAtTarget(context, { transaction, row });
    context.logger.debug("connection revoked", { serverId: row.serverId, atTarget });
    await deleteConnectionRow(transaction, row.id);
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.connection.revoked",
      actor: await connectionActorOf(context, transaction),
      data: { serverId: row.serverId },
    });
    return true;
  });
  if (!revoked) throw fundusErrorOf(notFoundError("The connection"));
  return { status: 204 };
}
