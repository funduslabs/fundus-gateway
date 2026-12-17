import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ServerChanges } from "../interfaces/ServerChanges.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Writes the changes of a server of the transaction's tenant and returns
 * the changed row. A new status clears the status reason unless the
 * changes give one.
 */
export async function updateServerRow(
  transaction: TenantTransaction,
  input: { readonly serverId: string; readonly changes: ServerChanges },
): Promise<IResult<ServerRow, RequestError>> {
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
