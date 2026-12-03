import { isFundusError } from "@funduslabs/core";
import { eventPrefix } from "@funduslabs/mcp-gateway-contracts";
import type { OperationResult } from "@funduslabs/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { findServer } from "../../servers/index.ts";
import { refreshTimeoutMs } from "../connectionConstants.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import { connectionRowOf } from "../mappers/connectionRowOf.ts";
import { grantOf } from "../mappers/grantOf.ts";
import { deleteConnection } from "../repositories/deleteConnection.ts";
import { findOwnConnection } from "../repositories/findOwnConnection.ts";
import { findTarget } from "../repositories/findTarget.ts";
import { connectionActorOf } from "./connectionActorOf.ts";

/**
 * Asks the target to revoke a connection's grant (RFC 7009), when it offers
 * revocation and the grant was issued by the server's current target to the
 * gateway's client there; whether it did. A refusal or an unreachable
 * target is logged and does not stop the revocation: the gateway deletes
 * the tokens either way, so nobody can use them through it.
 */
async function revokeAtTarget(
  context: RequestContext,
  input: { readonly transaction: TenantTransaction; readonly row: ConnectionRow },
): Promise<boolean> {
  const { transaction, row } = input;
  const oauth = context.oauthConnections;
  if (oauth === undefined) return false;
  const server = await findServer(transaction, { serverId: row.serverId });
  if (server === undefined || server.url !== row.serverUrl) return false;
  const found = await findTarget(transaction, {
    id: server.id,
    url: server.url,
    configuredAt: server.credentialUpdatedAt,
  });
  if (found === undefined || found.target.issuer !== row.issuer || found.client.clientId !== row.clientId) {
    return false;
  }
  // Not the request's signal: the tokens are deleted even if the caller left.
  const signal = AbortSignal.timeout(refreshTimeoutMs);
  try {
    const result = await oauth.revokeGrant({
      target: found.target,
      client: found.client,
      grant: grantOf(row),
      owner: { tenantId: transaction.tenantId, principalId: row.principalId },
      associatedData: connectionRowOf(row.id),
      signal,
    });
    return result.revoked;
  } catch (error) {
    // The deadline ends the request with the signal's own reason, not a `FundusError`.
    if (!isFundusError(error) && !signal.aborted) throw error;
    context.logger.info("connection not revoked at the target", {
      serverId: row.serverId,
      reason: isFundusError(error) ? error.code : "oauth_target_timeout",
    });
    return false;
  }
}

/**
 * `revokeConnection`: the caller revokes one of their own connections
 * ("My connections", FUN-109). Under the connection's row lock, so a
 * renewal running now finishes first and the newest grant is the one
 * revoked, the gateway asks the target to revoke the grant where it offers
 * revocation (RFC 7009 through `@funduslabs/secrets`), then deletes the
 * encrypted tokens and emits `mcp_gateway.connection_revoked` naming the
 * person by pseudonym, in one transaction. The tokens are deleted even when
 * the target refuses or does not answer. The person's next call to the
 * server is refused with the link to connect again (`-31004`). A connection
 * that is missing, of another person or of another tenant is `404`.
 */
export async function revokeConnection(
  context: RequestContext,
  connectionId: string,
): Promise<OperationResult> {
  const principalId = context.caller.principal.id;
  const revoked = await withTenantTransaction(context, async (transaction) => {
    const row = await findOwnConnection(transaction, { connectionId, principalId, lock: true });
    if (row === undefined) return false;
    const atTarget = await revokeAtTarget(context, { transaction, row });
    context.logger.info("connection revoked", { serverId: row.serverId, atTarget });
    await deleteConnection(transaction, row.id);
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
