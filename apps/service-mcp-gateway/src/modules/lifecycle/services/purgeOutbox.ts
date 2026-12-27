import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import type { ITenantPurgeRun } from "../interfaces/ITenantPurgeRun.ts";
import { purgeOutboxRows } from "../repositories/purgeOutboxRows.ts";
import { inPurgeLease } from "./inPurgeLease.ts";

/**
 * Deletes the outbox of a tenant that is deleted itself, in batches of their own transaction.
 *
 * @param run - The context, the tenant and the delivery's lease token.
 * @returns Nothing, or the error of a batch.
 */
export async function purgeOutbox(run: ITenantPurgeRun): Promise<IResult<void, IRequestError>> {
  for (;;) {
    // One batch after the other, each in a transaction that renews the lease.
    const purged = await inPurgeLease(run, async (transaction) =>
      ok(await purgeOutboxRows(transaction, PURGE_BATCH_SIZE)),
    );
    if (!purged.isOk) return purged;
    if (purged.value === 0) return ok(undefined);
  }
}
