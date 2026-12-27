import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { deleteConnectionRow } from "../../../repositories/deleteConnectionRow.ts";
import { findConnectionsOf } from "../repositories/findConnectionsOf.ts";
import { purgeConnectionMetadataRows } from "../repositories/purgeConnectionMetadataRows.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/**
 * One batch of the tenant purge: up to `limit` connections
 * of the transaction's tenant, each revoked at its target where it offers
 * revocation and then deleted with its tokens; once none is left, the
 * authorizations and targets. No event per connection: the purge emits one.
 * Returns how many rows it deleted, `0` when the module holds none.
 *
 * @param context - The OAuth connections client to revoke with and the logger.
 * @param transaction - The tenant transaction of the purge.
 * @param limit - The most connections, or other rows, to delete in this batch.
 * @returns The number of deleted rows; zero once the module holds none.
 */
export async function purgeConnectionRows(
  context: Pick<IApplicationContext, "oauthConnections" | "logger">,
  transaction: ITenantTransaction,
  limit: number,
): Promise<IResult<number, IRequestError>> {
  const rows = await findConnectionsOf(transaction, { limit });
  for (const row of rows) {
    const revoked = await revokeAtTarget(context, { transaction, row });
    if (!revoked.isOk) return revoked;
    await deleteConnectionRow(transaction, row.id);
  }
  if (rows.length > 0) return ok(rows.length);
  return ok(await purgeConnectionMetadataRows(transaction, limit));
}
