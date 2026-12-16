import { isFundusError } from "@funduslabs/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { findServer } from "../../servers/index.ts";
import { refreshTimeoutMs } from "../connectionConstants.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import { connectionRowOf } from "../mappers/connectionRowOf.ts";
import { grantOf } from "../mappers/grantOf.ts";
import { findTarget } from "../repositories/findTarget.ts";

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
): Promise<boolean> {
  const { transaction, row } = input;
  if (context.oauthConnections === undefined) return false;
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
    const oauth = await context.oauthConnections.clientOf(transaction.tenantId);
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
    context.logger.warn("connection not revoked at the target", {
      serverId: row.serverId,
      reason: isFundusError(error) ? error.code : "oauth_target_timeout",
    });
    return false;
  }
}
