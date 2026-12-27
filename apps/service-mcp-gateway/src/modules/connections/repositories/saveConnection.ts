import { sql } from "drizzle-orm";
import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { grantColumnsOf } from "../../../services/grantColumnsOf.ts";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";

/**
 * Stores a person's grant as their connection to a server of the
 * transaction's tenant under the id the grant is bound to: a new row, or
 * the person's existing connection to that server replaced, id, time of
 * connecting and last use included (connected again). Concurrent callbacks of one person end with one row,
 * the last one's.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The connection's ID, the person's ID, the server's ID and URL, and the OAuth grant to store.
 */
export async function saveConnection(
  transaction: ITenantTransaction,
  input: {
    readonly id: string;
    readonly principalId: string;
    readonly serverId: string;
    readonly serverUrl: string;
    readonly grant: IOAuthGrant;
  },
): Promise<void> {
  const grant = grantColumnsOf(input.grant);
  await transaction.database
    .insert(connectionsConnection)
    .values({
      tenantId: transaction.tenantId,
      id: input.id,
      principalId: input.principalId,
      serverId: input.serverId,
      serverUrl: input.serverUrl,
      ...grant,
    })
    .onConflictDoUpdate({
      target: [
        connectionsConnection.tenantId,
        connectionsConnection.principalId,
        connectionsConnection.serverId,
      ],
      set: {
        id: input.id,
        serverUrl: input.serverUrl,
        ...grant,
        createdAt: sql`now()`,
        updatedAt: sql`now()`,
        lastUsedAt: null,
      },
    });
}
