import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { lastUseResolutionMs } from "../constants/lastUseResolutionMs.ts";
import { refreshAheadMs } from "../constants/refreshAheadMs.ts";
import { refreshTimeoutMs } from "../constants/refreshTimeoutMs.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import type { ConnectionServer } from "../interfaces/ConnectionServer.ts";
import type { PersonalCredential } from "../interfaces/PersonalCredential.ts";
import { connectionRowOf } from "./connectionRowOf.ts";
import { grantOf } from "./grantOf.ts";
import { deleteConnectionRow } from "../repositories/deleteConnectionRow.ts";
import { expireAccessToken } from "../repositories/expireAccessToken.ts";
import { findServer } from "../../servers/repositories/findServer.ts";
import { findConnection } from "../repositories/findConnection.ts";
import { findTarget } from "../repositories/findTarget.ts";
import { markConnectionUsed } from "../repositories/markConnectionUsed.ts";
import { updateConnectionGrant } from "../repositories/updateConnectionGrant.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** Visible ASCII with inner spaces: a token no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** Runs work in a transaction of the connection's tenant: the caller's, or the server row's in the background. */
type Transact = <TValue>(
  work: (transaction: TenantTransaction) => Promise<IResult<TValue, RequestError>>,
) => Promise<IResult<TValue, RequestError>>;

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
 * server's target system: `Authorization: Bearer` with
 * their access token, decrypted for this request only. Without key management,
 * a connection, or with one made for another URL, issuer or client than the
 * server's target now, the person has to connect (`missing`). An access
 * token that expires within 30 seconds is renewed first, under a row lock
 * so concurrent requests renew once (a grant renewed meanwhile is used as it
 * is), checked again under the lock against the server's target, and the
 * rotated grant is stored even when the caller went away; a
 * renewal the target refuses (`oauth_grant_invalid`) removes the connection
 * with `mcp-gateway.connection.revoked` by the gateway (`missing`), any
 * other failure of the target is `unavailable` with the code of
 * `@fundusstack/secrets`. A connection whose token is sent records its last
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
): Promise<
  IResult<
    PersonalCredential & { readonly rejected?: () => Promise<IResult<void, RequestError>> },
    RequestError
  >
> {
  const oauthRead = await context.oauthConnections.clientOf(input.tenantId);
  if (!oauthRead.isOk) return oauthRead;
  const oauth = oauthRead.value;
  const { server, principalId, transact } = input;
  const read = await transact(async (transaction) =>
    ok({
      target: await findTarget(transaction, server),
      connection: await findConnection(transaction, { principalId, serverId: server.id }),
    }),
  );
  if (!read.isOk) return read;
  const { target } = read.value;
  let row = read.value.connection;
  if (row === undefined) return ok({ missing: "connection_missing" });
  if (target === undefined) return ok({ missing: "connection_stale" });
  // A grant is used only for the URL, issuer and client it was made for.
  const usable = (candidate: ConnectionRow): boolean =>
    candidate.serverUrl === server.url &&
    candidate.issuer === target.target.issuer &&
    candidate.clientId === target.client.clientId;
  if (!usable(row)) return ok({ missing: "connection_stale" });
  const owner = { tenantId: input.tenantId, principalId };
  if (expiring(row)) {
    if (row.refreshToken === null) return ok({ missing: "connection_expired" });
    const seen = row;
    const renewed = await transact(
      async (transaction): Promise<IResult<ConnectionRow | PersonalCredential, RequestError>> => {
        const locked = await findConnection(transaction, { principalId, serverId: server.id, lock: true });
        if (locked === undefined) return ok({ missing: "connection_missing" });
        // The server and its target as they are now: a grant is renewed only for the URL and configuration it was read for.
        const current = await findServer(transaction, { serverId: server.id });
        if (
          current === undefined ||
          current.url !== server.url ||
          current.credentialUpdatedAt?.getTime() !== server.configuredAt?.getTime() ||
          !usable(locked)
        ) {
          return ok({ missing: "connection_stale" });
        }
        // Another request renewed it, or the person connected again, while this one waited for the lock.
        if (locked.accessToken !== seen.accessToken && !expired(locked)) return ok(locked);
        if (!expiring(locked)) return ok(locked);
        if (locked.refreshToken === null) return ok({ missing: "connection_expired" });
        const refreshed = await oauth.refreshGrant({
          target: target.target,
          client: target.client,
          grant: grantOf(locked),
          owner,
          associatedData: connectionRowOf(locked.id),
          // Not the request's signal: a refresh the target has rotated must be stored, even if the caller left.
          signal: AbortSignal.timeout(refreshTimeoutMs),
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
      },
    );
    if (!renewed.isOk) return renewed;
    if (!("accessToken" in renewed.value)) return ok(renewed.value);
    row = renewed.value;
  }
  const associatedData = connectionRowOf(row.id);
  const token = oauth.accessTokenOf({ grant: grantOf(row), owner, associatedData });
  if (!token.isOk) return err(requestErrorOfStack(token.error));
  if (!HEADER_VALUE.test(token.value)) return ok({ unavailable: "credential_invalid" });
  const { id, accessToken, lastUsedAt } = row;
  // "My connections" shows when the gateway last sent the person's token.
  if (lastUsedAt === null || lastUsedAt.getTime() <= Date.now() - lastUseResolutionMs) {
    const marked = await transact(async (transaction) => ok(await markConnectionUsed(transaction, id)));
    if (!marked.isOk) return marked;
  }
  return ok({
    headers: { authorization: `Bearer ${token.value}` },
    rejected: () =>
      transact(async (transaction) =>
        ok(await expireAccessToken(transaction, { principalId, serverId: server.id, accessToken })),
      ),
  });
}
