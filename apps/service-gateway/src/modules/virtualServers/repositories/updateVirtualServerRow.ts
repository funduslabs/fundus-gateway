import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IVirtualServerChanges } from "../interfaces/IVirtualServerChanges.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/**
 * Writes the changes of a virtual server of the transaction's tenant and
 * returns the changed row; `updatedAt` moves also when only its tools
 * changed.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The virtual server's ID and the changed name or description, possibly none.
 * @returns The changed row, or `500` `internal` if the tenant has no such virtual server.
 */
export async function updateVirtualServerRow(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly changes: IVirtualServerChanges },
): Promise<IResult<IVirtualServerRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(virtualServersServer)
      .set({ ...input.changes, updatedAt: sql`now()` })
      .where(
        and(
          eq(virtualServersServer.tenantId, transaction.tenantId),
          eq(virtualServersServer.id, input.virtualServerId),
        ),
      )
      .returning(),
    `The virtual server ${input.virtualServerId} was not updated.`,
  );
}
