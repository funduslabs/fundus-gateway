import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { REFRESH_TIMEOUT_MS } from "../../../constants/REFRESH_TIMEOUT_MS.ts";
import type { IConnectionRow } from "../../../interfaces/IConnectionRow.ts";
import { connectionRowOf } from "../../../services/connectionRowOf.ts";
import { grantOf } from "../../../services/grantOf.ts";
import { findTarget } from "../../../repositories/findTarget.ts";
import type { IConnectionTarget } from "../../../interfaces/IConnectionTarget.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";

/**
 * The server's current target, when it issued the connection's grant to
 * the gateway's client there and the server is still at the grant's URL.
 *
 * @param transaction - The tenant transaction to read in.
 * @param row - The connection's row.
 * @returns The target, or `undefined` when the grant is not its.
 */
async function issuingTargetOf(
  transaction: ITenantTransaction,
  row: IConnectionRow,
): Promise<IConnectionTarget | undefined> {
  const server = await findServer(transaction, { serverId: row.serverId });
  if (server === undefined || server.url !== row.serverUrl) return undefined;
  const found = await findTarget(transaction, {
    id: server.id,
    url: server.url,
    configuredAt: server.credentialUpdatedAt,
  });
  if (found === undefined || found.target.issuer !== row.issuer || found.client.clientId !== row.clientId) {
    return undefined;
  }
  return found;
}

/**
 * Asks the target to revoke a connection's grant (RFC 7009), when it offers
 * revocation and the grant was issued by the server's current target to the
 * gateway's client there; whether it did. A refusal or an unreachable
 * target is logged and does not stop the revocation: the gateway deletes
 * the tokens either way, so nobody can use them through it.
 *
 * @param context - The OAuth connections client and the logger.
 * @param input - The tenant transaction and the connection's row.
 * @returns Whether the target revoked the grant; an error only for an unexpected failure before the deadline.
 */
export async function revokeAtTarget(
  context: Pick<IApplicationContext, "oauthConnections" | "logger">,
  input: { readonly transaction: ITenantTransaction; readonly row: IConnectionRow },
): Promise<IResult<boolean, IRequestError>> {
  const { transaction, row } = input;
  const found = await issuingTargetOf(transaction, row);
  if (found === undefined) return ok(false);
  // Not the request's signal: the tokens are deleted even if the caller left.
  const signal = AbortSignal.timeout(REFRESH_TIMEOUT_MS);
  const oauth = await context.oauthConnections.clientOf(transaction.tenantId);
  const result = !oauth.isOk
    ? ok(oauth)
    : await attempt(() =>
        oauth.value.revokeGrant({
          target: found.target,
          client: found.client,
          grant: grantOf(row),
          owner: { tenantId: transaction.tenantId, principalId: row.principalId },
          associatedData: connectionRowOf(row.id),
          signal,
        }),
      );
  // The deadline ends the request with the signal's own reason, not an error with a code.
  if (!result.isOk && !signal.aborted) return err(requestErrorOf(result.error));
  if (result.isOk && result.value.isOk) return ok(result.value.value.isRevoked);
  context.logger.warn("connection not revoked at the target", {
    serverId: row.serverId,
    reason: result.isOk && !result.value.isOk ? result.value.error.code : "oauth_target_timeout",
  });
  return ok(false);
}
