import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ServerCredential } from "../interfaces/ServerCredential.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Writes the credential configuration of a server of the transaction's
 * tenant (`null` removes it) and returns the changed row. The server's own
 * `updatedAt` stays: the configuration is its own resource.
 */
export async function updateServerCredentialRow(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly credential: ServerCredential | null },
): Promise<IResult<ServerRow, RequestError>> {
  const { credential } = input;
  return rowOf(
    await transaction.database
      .update(serversServer)
      .set({
        credentialReference: credential?.reference ?? null,
        credentialSecret: credential?.ciphertext ?? null,
        credentialInjection: credential?.injection ?? null,
        credentialHeaderName: credential?.headerName ?? null,
        credentialUpdatedAt: sql`now()`,
      })
      .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, input.serverId)))
      .returning(),
    `The credential of the server ${input.serverId} was not updated.`,
  );
}
