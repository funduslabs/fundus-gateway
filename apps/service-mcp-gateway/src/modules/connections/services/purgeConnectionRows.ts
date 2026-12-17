import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { deleteConnectionRow } from "../repositories/deleteConnectionRow.ts";
import { findConnectionsOf } from "../repositories/findConnectionsOf.ts";
import { purgeConnectionMetadataRows } from "../repositories/purgeConnectionMetadataRows.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/**
 * One batch of the tenant purge: up to `limit` connections
 * of the transaction's tenant, each revoked at its target where it offers
 * revocation and then deleted with its tokens; once none is left, the
 * authorizations and targets. No event per connection: the purge emits one.
 * Returns how many rows it deleted, `0` when the module holds none.
 */
export async function purgeConnectionRows(
  context: Pick<ApplicationContext, "oauthConnections" | "logger">,
  transaction: TenantTransaction,
  limit: number,
): Promise<IResult<number, RequestError>> {
  const rows = await findConnectionsOf(transaction, { limit });
  for (const row of rows) {
    const revoked = await revokeAtTarget(context, { transaction, row });
    if (!revoked.isOk) return revoked;
    await deleteConnectionRow(transaction, row.id);
  }
  if (rows.length > 0) return ok(rows.length);
  return ok(await purgeConnectionMetadataRows(transaction, limit));
}
