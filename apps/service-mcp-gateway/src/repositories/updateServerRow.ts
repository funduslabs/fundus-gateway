import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "./rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IServerChanges } from "../interfaces/IServerChanges.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Writes the changes of a server of the transaction's tenant and returns
 * the changed row. A new status clears the status reason unless the
 * changes give one.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The server's ID and the attributes to change.
 * @returns The changed row, or `internal` when no row was updated.
 */
export async function updateServerRow(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly changes: IServerChanges },
): Promise<IResult<IServerRow, IRequestError>> {
  const { owner, ...changes } = input.changes;
  return rowOf(
    await transaction.database
      .update(serversServer)
      .set({
        ...(changes.status === undefined ? {} : { statusReason: null }),
        ...changes,
        ...(owner === undefined ? {} : { ownerType: owner.type, ownerId: owner.id }),
        updatedAt: sql`now()`,
      })
      .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, input.serverId)))
      .returning(),
    `The server ${input.serverId} was not updated.`,
  );
}
