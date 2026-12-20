import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serversServer } from "../../../tables/serversServer.ts";

/**
 * Writes the credential configuration of a server of the transaction's
 * tenant (`null` removes it) and returns the changed row. The server's own
 * `updatedAt` stays: the configuration is its own resource.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The server's ID and its new credential configuration, or `null` to remove it.
 * @returns The changed row, or `500` `internal` when the tenant has no such server.
 */
export async function updateServerCredentialRow(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly credential: IServerCredential | null },
): Promise<IResult<IServerRow, IRequestError>> {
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
