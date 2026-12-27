import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  checkIfMatch,
  computeEtag,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { deleteConnectionRow } from "../../../repositories/deleteConnectionRow.ts";
import { findOwnConnection } from "../repositories/findOwnConnection.ts";
import { findOwnConnectionListRow } from "../repositories/findOwnConnectionListRow.ts";
import { connectionResourceOf } from "./connectionResourceOf.ts";
import { connectionActorOf } from "./connectionActorOf.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/**
 * `deleteConnection`: the caller revokes one of their own connections
 * ("My connections", FUN-109). Under the connection's row lock, so a
 * renewal running now finishes first and the newest grant is the one
 * revoked, the gateway asks the target to revoke the grant where it offers
 * revocation (RFC 7009 through `@fundusstack/server-sdk/secrets`), then deletes the
 * encrypted tokens and emits `mcp-gateway.connection.revoked` naming the
 * person by pseudonym, in one transaction. The tokens are deleted even when
 * the target refuses or does not answer. The person's next call to the
 * server is refused with the link to connect again (`-31004`). A connection
 * that is missing, of another person or of another tenant is `404`.
 * `If-Match` must be the strong `ETag` of the connection as
 * `getConnection` shows it (`428` without one, after the permission check),
 * checked under the lock (`412` otherwise).
 * Needs `mcp-gateway.use` (`403`).
 *
 * @param context - The request context of the person revoking.
 * @param input - The connection's ID and the request's `If-Match` header, if any.
 * @returns A `204` once the connection is deleted.
 */
export async function deleteConnection(
  context: IRequestContext,
  input: { readonly connectionId: string; readonly ifMatch: string | undefined },
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const { connectionId } = input;
  const ifMatch = input.ifMatch?.trim();
  if (ifMatch === undefined || ifMatch === "") {
    return err({
      code: "precondition_required",
      detail: "If-Match is required.",
      source: { header: "If-Match" },
    });
  }
  const principalId = context.caller.principal.id;
  const revoked = await withTenantTransaction(context, async (transaction) => {
    const row = await findOwnConnection(transaction, { connectionId, principalId, shouldLock: true });
    if (row === undefined) return err(notFoundError("The connection"));
    const current = await findOwnConnectionListRow(transaction, { connectionId, principalId });
    if (current === undefined) return err(notFoundError("The connection"));
    const matches = checkIfMatch({ ifMatch, currentEtag: computeEtag(connectionResourceOf(current)) });
    if (!matches.isOk) return matches;
    const atTarget = await revokeAtTarget(context, { transaction, row });
    if (!atTarget.isOk) return atTarget;
    context.logger.debug("connection revoked", { serverId: row.serverId, atTarget: atTarget.value });
    await deleteConnectionRow(transaction, row.id);
    const actor = await connectionActorOf(context, transaction);
    if (!actor.isOk) return actor;
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.connection.revoked",
      actor: actor.value,
      data: { serverId: row.serverId },
    });
    if (!emitted.isOk) return emitted;
    return ok(undefined);
  });
  if (!revoked.isOk) return revoked;
  return ok({ status: 204 });
}
