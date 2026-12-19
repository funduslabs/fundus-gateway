import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../interfaces/ApplicationContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { refreshTimeoutMs } from "../../../constants/refreshTimeoutMs.ts";
import type { ConnectionRow } from "../../../interfaces/ConnectionRow.ts";
import { connectionRowOf } from "../../../services/connectionRowOf.ts";
import { grantOf } from "../../../services/grantOf.ts";
import { findTarget } from "../../../repositories/findTarget.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";

/**
 * Asks the target to revoke a connection's grant (RFC 7009), when it offers
 * revocation and the grant was issued by the server's current target to the
 * gateway's client there; whether it did. A refusal or an unreachable
 * target is logged and does not stop the revocation: the gateway deletes
 * the tokens either way, so nobody can use them through it.
 */
export async function revokeAtTarget(
  context: Pick<ApplicationContext, "oauthConnections" | "logger">,
  input: { readonly transaction: TenantTransaction; readonly row: ConnectionRow },
): Promise<IResult<boolean, RequestError>> {
  const { transaction, row } = input;
  const server = await findServer(transaction, { serverId: row.serverId });
  if (server === undefined || server.url !== row.serverUrl) return ok(false);
  const found = await findTarget(transaction, {
    id: server.id,
    url: server.url,
    configuredAt: server.credentialUpdatedAt,
  });
  if (found === undefined || found.target.issuer !== row.issuer || found.client.clientId !== row.clientId) {
    return ok(false);
  }
  // Not the request's signal: the tokens are deleted even if the caller left.
  const signal = AbortSignal.timeout(refreshTimeoutMs);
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
  if (result.isOk && result.value.isOk) return ok(result.value.value.revoked);
  context.logger.warn("connection not revoked at the target", {
    serverId: row.serverId,
    reason: result.isOk && !result.value.isOk ? result.value.error.code : "oauth_target_timeout",
  });
  return ok(false);
}
