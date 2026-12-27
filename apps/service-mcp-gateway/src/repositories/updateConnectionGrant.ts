import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "./rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq, sql } from "drizzle-orm";
import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";
import { grantColumnsOf } from "../services/grantColumnsOf.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Stores a renewed grant of a connection of the transaction's tenant and returns the row.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The connection's ID and its renewed OAuth grant.
 * @returns The changed row, or `internal` when no row was updated.
 */
export async function updateConnectionGrant(
  transaction: ITenantTransaction,
  input: { readonly id: string; readonly grant: IOAuthGrant },
): Promise<IResult<IConnectionRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(connectionsConnection)
      .set({ ...grantColumnsOf(input.grant), updatedAt: sql`now()` })
      .where(
        and(eq(connectionsConnection.tenantId, transaction.tenantId), eq(connectionsConnection.id, input.id)),
      )
      .returning(),
    `The connection ${input.id} was not updated.`,
  );
}
