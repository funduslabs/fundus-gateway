import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { ConnectionServer } from "../../../interfaces/ConnectionServer.ts";
import type { ConnectionTarget } from "../../../interfaces/ConnectionTarget.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";
import { findTarget } from "../../../repositories/findTarget.ts";

/**
 * Stores the target found for a server of the transaction's tenant in place
 * of a stale one, while the server (locked) still has the URL and
 * configuration it was found for (`409` `server_changed` otherwise), and returns the stored target: when another request
 * stored one for the same URL and configuration first, that one, so every
 * authorization of the server uses one client.
 */
export async function storeTarget(
  transaction: TenantTransaction,
  input: { readonly server: ConnectionServer; readonly found: ConnectionTarget },
): Promise<IResult<ConnectionTarget, RequestError>> {
  const { server, found } = input;
  const configuredAt = server.configuredAt;
  // A discovery that ran for an older URL or configuration never replaces the target of the current one.
  const current = await findServer(transaction, { serverId: server.id, lock: true });
  if (
    current === undefined ||
    current.url !== server.url ||
    current.credentialUpdatedAt?.getTime() !== configuredAt?.getTime()
  ) {
    return err({
      code: "server_changed",
      detail: "The server changed while its target was found; start again.",
    });
  }
  await transaction.database.delete(connectionsTarget).where(
    and(
      eq(connectionsTarget.tenantId, transaction.tenantId),
      eq(connectionsTarget.serverId, server.id),
      or(
        ne(connectionsTarget.serverUrl, server.url),
        // Made for another callback URL: the tenant's origin changed.
        ne(connectionsTarget.redirectUri, found.redirectUri),
        configuredAt === null
          ? sql`${connectionsTarget.configuredAt} is not null`
          : or(isNull(connectionsTarget.configuredAt), ne(connectionsTarget.configuredAt, configuredAt)),
      ),
    ),
  );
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
