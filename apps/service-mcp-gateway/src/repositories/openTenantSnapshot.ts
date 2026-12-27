import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { IGatewayDatabase } from "../interfaces/IGatewayDatabase.ts";
import type { ITenantSnapshot } from "../interfaces/ITenantSnapshot.ts";
import type { ITenantTransactionContext } from "../interfaces/ITenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/** How long an open snapshot may wait between two reads before PostgreSQL ends it. */
const IDLE_TIMEOUT_MS = 60_000;

/**
 * Opens a read-only transaction of the caller's tenant on one snapshot
 * (`repeatable read`) on the pool of exports, and keeps it open across
 * several reads, for a response streamed from reads that must agree with
 * each other, such as an export and its count. It takes a connection of
 * `exportDatabase` only, so writes the request still makes on the pool of
 * calls neither wait on nor starve it. A failed read is the cause of a
 * `500` `internal`, without its statement and parameters. `close` ends it; so does PostgreSQL after
 * a minute without a statement (a client that stopped reading), which fails
 * the next read.
 *
 * @param context - The tenant transaction context of the caller with the pool of exports.
 * @returns The open snapshot, or the error that kept the transaction from opening.
 */
export function openTenantSnapshot(
  context: ITenantTransactionContext & { readonly exportDatabase: IGatewayDatabase },
): Promise<IResult<ITenantSnapshot, IRequestError>> {
  return new Promise((resolve) => {
    let close: () => void = () => {};
    const closed = new Promise<void>((resolveClosed) => {
      close = resolveClosed;
    });
    let isOpen = false;
    void runTenantTransaction(
      { database: context.exportDatabase, start: context.start },
      {
        tenantId: context.caller.tenantId,
        isSnapshot: true,
        work: async (transaction) => {
          await transaction.database.execute(
            sql`select set_config('idle_in_transaction_session_timeout', ${String(IDLE_TIMEOUT_MS)}, true)`,
          );
          isOpen = true;
          resolve(
            ok({
              read: async (work) => {
                const read = await attempt(() => work(transaction));
                return read.isOk ? read : err(requestErrorOf(read.error));
              },
              close,
            }),
          );
          await closed;
          return ok(undefined);
        },
      },
    ).then((result) => {
      // Once open, a failure (the idle limit) surfaces in the next read instead.
      if (!result.isOk && !isOpen) resolve(result);
    });
  });
}
