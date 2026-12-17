import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { VirtualServerChanges } from "../interfaces/VirtualServerChanges.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/**
 * Writes the changes of a virtual server of the transaction's tenant and
 * returns the changed row; `updatedAt` moves also when only its tools
 * changed.
 */
export async function updateVirtualServerRow(
  transaction: TenantTransaction,
  input: { readonly virtualServerId: string; readonly changes: VirtualServerChanges },
): Promise<IResult<VirtualServerRow, RequestError>> {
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
