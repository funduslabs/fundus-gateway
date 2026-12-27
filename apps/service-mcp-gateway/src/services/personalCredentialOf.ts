import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITransact } from "../interfaces/ITransact.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { LAST_USE_RESOLUTION_MS } from "../constants/LAST_USE_RESOLUTION_MS.ts";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";
import type { IConnectionServer } from "../interfaces/IConnectionServer.ts";
import type { IPersonalCredential } from "../interfaces/IPersonalCredential.ts";
import type { IRejectableCredential } from "../interfaces/IRejectableCredential.ts";
import type { IRenewConnectionArgs } from "../interfaces/IRenewConnectionArgs.ts";
import { connectionRowOf } from "./connectionRowOf.ts";
import { grantOf } from "./grantOf.ts";
import { isConnectionUsable } from "./isConnectionUsable.ts";
import { isTokenExpiring } from "./isTokenExpiring.ts";
import { renewConnection } from "./renewConnection.ts";
import { expireAccessToken } from "../repositories/expireAccessToken.ts";
import { findConnection } from "../repositories/findConnection.ts";
import { findTarget } from "../repositories/findTarget.ts";
import { markConnectionUsed } from "../repositories/markConnectionUsed.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/** Visible ASCII with inner spaces: a token no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/**
 * The connection to send the token of: the one read, or renewed first when
 * its access token expires within 30 seconds; without a refresh token it has expired.
 *
 * @param context - The logger of a failed renewal.
 * @param input - The tenant's client, the server, its target, the grant's owner, the row as read and the transaction runner.
 * @returns The row, or why there is no credential, or the error of a failed read or write.
 */
async function currentConnectionOf(
  context: Pick<IApplicationContext, "logger">,
  input: IRenewConnectionArgs,
): Promise<IResult<IConnectionRow | IPersonalCredential, IRequestError>> {
  if (!isTokenExpiring(input.seen)) return ok(input.seen);
  if (input.seen.refreshToken === null) return ok({ missing: "connection_expired" });
  return renewConnection(context, input);
}

/**
 * The `Authorization: Bearer` header of the connection's access token,
 * decrypted for this request only; records the connection's last use, to
 * the minute, for "My connections".
 *
 * @param input - The tenant's client, the server, the grant's owner, the transaction runner and the row.
 * @returns The headers with `rejected`, `unavailable` for a token no header can carry, or the error of a failed write.
 */
async function bearerOf(
  input: Pick<IRenewConnectionArgs, "oauth" | "server" | "owner" | "transact"> & {
    readonly row: IConnectionRow;
  },
): Promise<IResult<IRejectableCredential, IRequestError>> {
  const { row, owner, transact } = input;
  const token = input.oauth.accessTokenOf({
    grant: grantOf(row),
    owner,
    associatedData: connectionRowOf(row.id),
  });
  if (!token.isOk) return err(requestErrorOfStack(token.error));
  if (!HEADER_VALUE.test(token.value)) return ok({ unavailable: "credential_invalid" });
  const { id, accessToken, lastUsedAt } = row;
  if (lastUsedAt === null || lastUsedAt.getTime() <= Date.now() - LAST_USE_RESOLUTION_MS) {
    const marked = await transact(async (transaction) => ok(await markConnectionUsed(transaction, id)));
    if (!marked.isOk) return marked;
  }
  const serverId = input.server.id;
  return ok({
    headers: { authorization: `Bearer ${token.value}` },
    rejected: () =>
      transact(async (transaction) =>
        ok(await expireAccessToken(transaction, { principalId: owner.principalId, serverId, accessToken })),
      ),
  });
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
 * `@fundusstack/server-sdk/secrets`. A connection whose token is sent records its last
 * use, to the minute. `rejected` marks the token expired after the target
 * refused it, so the next request renews it.
 *
 * @param context - The OAuth connections of the application and its logger.
 * @param input - The tenant's and the person's IDs, the server, and the transaction runner of the connection's tenant.
 * @returns The headers with `rejected`, or why there are none, or the error of a failed read or write.
 */
export async function personalCredentialOf(
  context: Pick<IApplicationContext, "oauthConnections" | "logger">,
  input: {
    readonly tenantId: string;
    readonly principalId: string;
    readonly server: IConnectionServer;
    readonly transact: ITransact;
  },
): Promise<IResult<IRejectableCredential, IRequestError>> {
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
  const { target, connection } = read.value;
  if (connection === undefined) return ok({ missing: "connection_missing" });
  if (target === undefined) return ok({ missing: "connection_stale" });
  if (!isConnectionUsable(connection, server, target)) return ok({ missing: "connection_stale" });
  const owner = { tenantId: input.tenantId, principalId };
  const current = await currentConnectionOf(context, {
    oauth,
    server,
    target,
    owner,
    seen: connection,
    transact,
  });
  if (!current.isOk) return current;
  if (!("accessToken" in current.value)) return ok(current.value);
  return bearerOf({ oauth, server, owner, transact, row: current.value });
}
