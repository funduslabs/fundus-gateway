import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";
import type { IPersonalCredential } from "../interfaces/IPersonalCredential.ts";
import type { IRenewConnectionArgs } from "../interfaces/IRenewConnectionArgs.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { REFRESH_TIMEOUT_MS } from "../constants/REFRESH_TIMEOUT_MS.ts";
import { gatewayOutbox } from "./gatewayOutbox.ts";
import { outboxTransactionOf } from "../repositories/outboxTransactionOf.ts";
import { connectionRowOf } from "./connectionRowOf.ts";
import { grantOf } from "./grantOf.ts";
import { isConnectionUsable } from "./isConnectionUsable.ts";
import { isTokenExpiring } from "./isTokenExpiring.ts";
import { deleteConnectionRow } from "../repositories/deleteConnectionRow.ts";
import { findServer } from "../repositories/findServer.ts";
import { findConnection } from "../repositories/findConnection.ts";
import { updateConnectionGrant } from "../repositories/updateConnectionGrant.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/**
 * Whether the access token of a connection has expired.
 *
 * @param row - The connection's row.
 * @returns Whether it expired.
 */
function isTokenExpired(row: IConnectionRow): boolean {
  return row.expiresAt !== null && row.expiresAt.getTime() <= Date.now();
}

/**
 * Locks the connection and checks it again against the server and its
 * target as they are now: a grant is renewed only for the URL and
 * configuration it was read for.
 *
 * @param transaction - The tenant transaction.
 * @param input - The server, its target and the grant's owner.
 * @returns The locked row, or why there is no credential.
 */
async function lockUsable(
  transaction: ITenantTransaction,
  input: IRenewConnectionArgs,
): Promise<IConnectionRow | IPersonalCredential> {
  const { server } = input;
  const locked = await findConnection(transaction, {
    principalId: input.owner.principalId,
    serverId: server.id,
    shouldLock: true,
  });
  if (locked === undefined) return { missing: "connection_missing" };
  const current = await findServer(transaction, { serverId: server.id });
  if (
    current === undefined ||
    current.url !== server.url ||
    current.credentialUpdatedAt?.getTime() !== server.configuredAt?.getTime() ||
    !isConnectionUsable(locked, server, input.target)
  ) {
    return { missing: "connection_stale" };
  }
  return locked;
}

/**
 * Refreshes the locked grant at the target and stores the rotated one; a
 * refresh the target refuses (`oauth_grant_invalid`) removes the connection
 * with `mcp-gateway.connection.revoked` by the gateway, any other failure of
 * the target is `unavailable`.
 *
 * @param context - The logger of a failed renewal.
 * @param transaction - The tenant transaction with the connection locked.
 * @param input - The renewal's arguments and the locked row.
 * @returns The renewed row, or why there is no credential, or the error of a failed write.
 */
async function refreshLocked(
  context: Pick<IApplicationContext, "logger">,
  transaction: ITenantTransaction,
  input: IRenewConnectionArgs & { readonly locked: IConnectionRow },
): Promise<IResult<IConnectionRow | IPersonalCredential, IRequestError>> {
  const { locked, target, server } = input;
  const refreshed = await input.oauth.refreshGrant({
    target: target.target,
    client: target.client,
    grant: grantOf(locked),
    owner: input.owner,
    associatedData: connectionRowOf(locked.id),
    // Not the request's signal: a refresh the target has rotated must be stored, even if the caller left.
    signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
  });
  if (refreshed.isOk)
    return await updateConnectionGrant(transaction, { id: locked.id, grant: refreshed.value });
  const { error } = refreshed;
  if (!error.code.startsWith("oauth_")) return err(requestErrorOfStack(error));
  context.logger.warn("connection not renewed", { serverId: server.id, reason: error.code });
  if (error.code !== "oauth_grant_invalid") return ok({ unavailable: error.code });
  await deleteConnectionRow(transaction, locked.id);
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.connection.revoked",
    actor: { type: "system" },
    data: { serverId: server.id },
  });
  if (!emitted.isOk) return emitted;
  return ok({ missing: "connection_revoked" });
}

/**
 * Renews an expiring access token under a row lock, so concurrent requests
 * renew once: a grant renewed meanwhile, or a new connection, is used as it
 * is; the connection is checked again under the lock against the server's
 * target, and the rotated grant is stored even when the caller went away.
 *
 * @param context - The logger of a failed renewal.
 * @param input - The tenant's client, the server, its target, the grant's owner, the row as read and the transaction runner.
 * @returns The row to send the token of, or why there is no credential, or the error of a failed read or write.
 */
export function renewConnection(
  context: Pick<IApplicationContext, "logger">,
  input: IRenewConnectionArgs,
): Promise<IResult<IConnectionRow | IPersonalCredential, IRequestError>> {
  return input.transact(
    async (transaction): Promise<IResult<IConnectionRow | IPersonalCredential, IRequestError>> => {
      const locked = await lockUsable(transaction, input);
      if (!("accessToken" in locked)) return ok(locked);
      // Another request renewed it, or the person connected again, while this one waited for the lock.
      if (locked.accessToken !== input.seen.accessToken && !isTokenExpired(locked)) return ok(locked);
      if (!isTokenExpiring(locked)) return ok(locked);
      if (locked.refreshToken === null) return ok({ missing: "connection_expired" });
      return refreshLocked(context, transaction, { ...input, locked });
    },
  );
}
