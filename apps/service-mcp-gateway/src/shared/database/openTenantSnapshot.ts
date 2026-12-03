import { sql } from "drizzle-orm";
import type { GatewayDatabase } from "./interfaces/GatewayDatabase.ts";
import type { TenantSnapshot } from "./interfaces/TenantSnapshot.ts";
import type { TenantTransactionContext } from "./interfaces/TenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";
import { withoutQueryParameters } from "./withoutQueryParameters.ts";

/** How long an open snapshot may wait between two reads before PostgreSQL ends it. */
const IDLE_TIMEOUT_MS = 60_000;

/**
 * Opens a read-only transaction of the caller's tenant on one snapshot
 * (`repeatable read`) on the pool of exports, and keeps it open across
 * several reads, for a response streamed from reads that must agree with
 * each other, such as an export and its count. It takes a connection of
 * `exportDatabase` only, so writes the request still makes on the pool of
 * calls neither wait on nor starve it. A failed read comes back without
 * its statement and parameters. `close` ends it; so does PostgreSQL after
 * a minute without a statement (a client that stopped reading), which fails
 * the next read.
 */
export function openTenantSnapshot(
  context: TenantTransactionContext & { readonly exportDatabase: GatewayDatabase },
): Promise<TenantSnapshot> {
  return new Promise((resolve, reject) => {
    let close: () => void = () => {};
    const closed = new Promise<void>((resolveClosed) => {
      close = resolveClosed;
    });
    let opened = false;
    runTenantTransaction(
      { database: context.exportDatabase, start: context.start },
      {
        tenantId: context.caller.tenantId,
        snapshot: true,
        work: async (transaction) => {
          await transaction.database.execute(
            sql`select set_config('idle_in_transaction_session_timeout', ${String(IDLE_TIMEOUT_MS)}, true)`,
          );
          opened = true;
          resolve({
            read: (work) =>
              work(transaction).catch((error: unknown) => {
                throw withoutQueryParameters(error);
              }),
            close,
          });
          await closed;
        },
      },
    ).catch((error: unknown) => {
      // Once open, a failure (the idle limit) surfaces in the next read instead.
      if (!opened) reject(error);
    });
  });
}
