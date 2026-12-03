import { isFundusError } from "@funduslabs/core";
import { eventPrefix, eventSource } from "@funduslabs/mcp-gateway-contracts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { lastUseResolutionMs, refreshAheadMs, refreshTimeoutMs } from "../connectionConstants.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import type { ConnectionServer } from "../interfaces/ConnectionServer.ts";
import type { PersonalCredential } from "../interfaces/PersonalCredential.ts";
import { connectionRowOf } from "../mappers/connectionRowOf.ts";
import { grantOf } from "../mappers/grantOf.ts";
import { deleteConnection } from "../repositories/deleteConnection.ts";
import { expireAccessToken } from "../repositories/expireAccessToken.ts";
import { findServer } from "../../servers/index.ts";
import { findConnection } from "../repositories/findConnection.ts";
import { findTarget } from "../repositories/findTarget.ts";
import { markConnectionUsed } from "../repositories/markConnectionUsed.ts";
import { updateConnectionGrant } from "../repositories/updateConnectionGrant.ts";

/** Visible ASCII with inner spaces: a token no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** Runs work in a transaction of the connection's tenant: the caller's, or the server row's in the background. */
type Transact = <TResult>(work: (transaction: TenantTransaction) => Promise<TResult>) => Promise<TResult>;

/** Whether the access token of a connection expires within `refreshAheadMs` or has expired. */
function expiring(row: ConnectionRow): boolean {
  return row.expiresAt !== null && row.expiresAt.getTime() <= Date.now() + refreshAheadMs;
}

/** Whether the access token of a connection has expired. */
function expired(row: ConnectionRow): boolean {
  return row.expiresAt !== null && row.expiresAt.getTime() <= Date.now();
}

/**
 * The credential a person's connection gives one upstream request to a
 * server's target system (ADR 0025 §5, §6): `Authorization: Bearer` with
 * their access token, decrypted for this request only. Without a key ring,
 * a connection, or with one made for another URL, issuer or client than the
 * server's target now, the person has to connect (`missing`). An access
 * token that expires within 30 seconds is renewed first, under a row lock
 * so concurrent requests renew once (a grant renewed meanwhile is used as it
 * is), checked again under the lock against the server's target, and the
 * rotated grant is stored even when the caller went away; a
 * renewal the target refuses (`oauth_grant_invalid`) removes the connection
 * with `mcp_gateway.connection_revoked` by the gateway (`missing`), any
 * other failure of the target is `unavailable` with the code of
 * `@funduslabs/secrets`. A connection whose token is sent records its last
 * use, to the minute. `rejected` marks the token expired after the target
 * refused it, so the next request renews it.
 */
export async function personalCredentialOf(
  context: Pick<ApplicationContext, "oauthConnections" | "logger">,
  input: {
    readonly tenantId: string;
    readonly principalId: string;
    readonly server: ConnectionServer;
    readonly transact: Transact;
  },
): Promise<PersonalCredential & { readonly rejected?: () => Promise<void> }> {
  const oauth = context.oauthConnections;
  if (oauth === undefined) return { missing: "connections_unavailable" };
  const { server, principalId, transact } = input;
  const read = await transact(async (transaction) => ({
    target: await findTarget(transaction, server),
    connection: await findConnection(transaction, { principalId, serverId: server.id }),
  }));
  const { target } = read;
  let row = read.connection;
  if (row === undefined) return { missing: "connection_missing" };
  if (target === undefined) return { missing: "connection_stale" };
  // A grant is used only for the URL, issuer and client it was made for.
  const usable = (candidate: ConnectionRow): boolean =>
    candidate.serverUrl === server.url &&
    candidate.issuer === target.target.issuer &&
    candidate.clientId === target.client.clientId;
  if (!usable(row)) return { missing: "connection_stale" };
  const owner = { tenantId: input.tenantId, principalId };
  if (expiring(row)) {
    if (row.refreshToken === null) return { missing: "connection_expired" };
    const seen = row;
    const renewed = await transact(async (transaction): Promise<ConnectionRow | PersonalCredential> => {
      const locked = await findConnection(transaction, { principalId, serverId: server.id, lock: true });
      if (locked === undefined) return { missing: "connection_missing" };
      // The server and its target as they are now: a grant is renewed only for the URL and configuration it was read for.
      const current = await findServer(transaction, { serverId: server.id });
      if (
        current === undefined ||
        current.url !== server.url ||
        current.credentialUpdatedAt?.getTime() !== server.configuredAt?.getTime() ||
        !usable(locked)
      ) {
        return { missing: "connection_stale" };
      }
      // Another request renewed it, or the person connected again, while this one waited for the lock.
      if (locked.accessToken !== seen.accessToken && !expired(locked)) return locked;
      if (!expiring(locked)) return locked;
      if (locked.refreshToken === null) return { missing: "connection_expired" };
      try {
        const grant = await oauth.refreshGrant({
          target: target.target,
          client: target.client,
          grant: grantOf(locked),
          owner,
          associatedData: connectionRowOf(locked.id),
          // Not the request's signal: a refresh the target has rotated must be stored, even if the caller left.
          signal: AbortSignal.timeout(refreshTimeoutMs),
        });
        return await updateConnectionGrant(transaction, { id: locked.id, grant });
      } catch (error) {
        if (!isFundusError(error) || !error.code.startsWith("oauth_")) throw error;
        context.logger.info("connection not renewed", { serverId: server.id, reason: error.code });
        if (error.code !== "oauth_grant_invalid") return { unavailable: error.code };
        await deleteConnection(transaction, locked.id);
        await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
          type: `${eventPrefix}.connection_revoked`,
          actor: { type: "system", id: eventSource },
          data: { serverId: server.id },
        });
        return { missing: "connection_revoked" };
      }
    });
    if (!("accessToken" in renewed)) return renewed;
    row = renewed;
  }
  const associatedData = connectionRowOf(row.id);
  const token = oauth.accessTokenOf({ grant: grantOf(row), owner, associatedData });
  if (!HEADER_VALUE.test(token)) return { unavailable: "credential_invalid" };
  const { id, accessToken, lastUsedAt } = row;
  // "My connections" shows when the gateway last sent the person's token.
  if (lastUsedAt === null || lastUsedAt.getTime() <= Date.now() - lastUseResolutionMs) {
    await transact((transaction) => markConnectionUsed(transaction, id));
  }
  return {
    headers: { authorization: `Bearer ${token}` },
    rejected: () =>
      transact((transaction) =>
        expireAccessToken(transaction, { principalId, serverId: server.id, accessToken }),
      ),
  };
}
