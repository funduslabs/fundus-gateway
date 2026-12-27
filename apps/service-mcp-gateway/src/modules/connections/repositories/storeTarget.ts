import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { IConnectionServer } from "../../../interfaces/IConnectionServer.ts";
import type { IConnectionTarget } from "../../../interfaces/IConnectionTarget.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";
import { findTarget } from "../../../repositories/findTarget.ts";

/**
 * Whether the server, locked, still has the URL and configuration the target was found for.
 *
 * @param transaction - The tenant transaction to read in.
 * @param server - The server as it was when the target was found.
 * @returns Whether it is unchanged.
 */
async function isServerUnchanged(
  transaction: ITenantTransaction,
  server: IConnectionServer,
): Promise<boolean> {
  const current = await findServer(transaction, { serverId: server.id, shouldLock: true });
  return (
    current !== undefined &&
    current.url === server.url &&
    current.credentialUpdatedAt?.getTime() === server.configuredAt?.getTime()
  );
}

/**
 * Deletes the server's targets found for another URL, callback URL or configuration.
 *
 * @param transaction - The tenant transaction to write in.
 * @param server - The server as it was when the target was found.
 * @param redirectUri - The callback URL of the found target.
 * @returns Nothing.
 */
async function deleteStaleTargets(
  transaction: ITenantTransaction,
  server: IConnectionServer,
  redirectUri: string,
): Promise<void> {
  const { configuredAt } = server;
  await transaction.database.delete(connectionsTarget).where(
    and(
      eq(connectionsTarget.tenantId, transaction.tenantId),
      eq(connectionsTarget.serverId, server.id),
      or(
        ne(connectionsTarget.serverUrl, server.url),
        // Made for another callback URL: the tenant's origin changed.
        ne(connectionsTarget.redirectUri, redirectUri),
        configuredAt === null
          ? sql`${connectionsTarget.configuredAt} is not null`
          : or(isNull(connectionsTarget.configuredAt), ne(connectionsTarget.configuredAt, configuredAt)),
      ),
    ),
  );
}

/**
 * Stores the target found for a server of the transaction's tenant in place
 * of a stale one, while the server (locked) still has the URL and
 * configuration it was found for (`409` `server_changed` otherwise), and returns the stored target: when another request
 * stored one for the same URL and configuration first, that one, so every
 * authorization of the server uses one client.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The server as it was when the target was found, and the found target with its client.
 * @returns The stored target, or `server_changed`, or `internal` if no target could be read back.
 */
export async function storeTarget(
  transaction: ITenantTransaction,
  input: { readonly server: IConnectionServer; readonly found: IConnectionTarget },
): Promise<IResult<IConnectionTarget, IRequestError>> {
  const { server, found } = input;
  const configuredAt = server.configuredAt;
  // A discovery that ran for an older URL or configuration never replaces the target of the current one.
  if (!(await isServerUnchanged(transaction, server))) {
    return err({
      code: "server_changed",
      detail: "The server changed while its target was found; start again.",
    });
  }
  await deleteStaleTargets(transaction, server, found.redirectUri);
  await transaction.database
    .insert(connectionsTarget)
    .values({
      tenantId: transaction.tenantId,
      serverId: server.id,
      serverUrl: server.url,
      configuredAt,
      redirectUri: found.redirectUri,
      target: found.target,
      client: found.client,
    })
    .onConflictDoNothing();
  const stored = await findTarget(transaction, server);
  if (stored !== undefined) return ok(stored);
  return err({
    code: "internal",
    detail: "The request could not be completed.",
    cause: new Error(`The target of the server ${server.id} was not stored.`),
  });
}
