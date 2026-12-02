import { and, eq, gt, isNull, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionServer } from "../interfaces/ConnectionServer.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";

/**
 * Uses up the authorization of a `state`, atomically: `true` only for the
 * first use, by the person who started it, for its server while it keeps
 * the URL and configuration the authorization started with, before it
 * expired. The row is deleted either way it matched.
 */
export async function consumeAuthorization(
  transaction: TenantTransaction,
  input: {
    readonly stateId: string;
    readonly principalId: string;
    readonly server: ConnectionServer;
  },
): Promise<boolean> {
  const used = await transaction.database
    .delete(connectionsAuthorization)
    .where(
      and(
        eq(connectionsAuthorization.tenantId, transaction.tenantId),
        eq(connectionsAuthorization.stateId, input.stateId),
        eq(connectionsAuthorization.principalId, input.principalId),
        eq(connectionsAuthorization.serverId, input.server.id),
        eq(connectionsAuthorization.serverUrl, input.server.url),
        input.server.configuredAt === null
          ? isNull(connectionsAuthorization.configuredAt)
          : eq(connectionsAuthorization.configuredAt, input.server.configuredAt),
        gt(connectionsAuthorization.expiresAt, sql`now()`),
      ),
    )
    .returning({ id: connectionsAuthorization.id });
  return used.length === 1;
}
