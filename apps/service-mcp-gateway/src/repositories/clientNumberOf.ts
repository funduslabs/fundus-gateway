import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { rowOf } from "./rowOf.ts";
import { and, eq, sql } from "drizzle-orm";
import { auditClientsLockKey } from "./auditClientsLockKey.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { auditClient } from "../tables/auditClient.ts";

/** The number of a client the tenant already has. */
async function findClientNumber(
  transaction: ITenantTransaction,
  clientId: string,
): Promise<number | undefined> {
  const [row] = await transaction.database
    .select({ number: auditClient.number })
    .from(auditClient)
    .where(and(eq(auditClient.tenantId, transaction.tenantId), eq(auditClient.clientId, clientId)))
    .limit(1);
  return row?.number;
}

/**
 * The number of the client in the transaction's tenant: the one it has, or
 * for a new client the next one, taken under the tenant's lock of client
 * numbers so two new clients never take the same number. A known client
 * takes no lock.
 *
 * @param transaction - The tenant transaction to read and write in.
 * @param clientId - The client's ID as the caller identified it.
 * @returns The client's number, or an error when a new client's row was not written.
 */
export async function clientNumberOf(
  transaction: ITenantTransaction,
  clientId: string,
): Promise<IResult<number, IRequestError>> {
  const known = await findClientNumber(transaction, clientId);
  if (known !== undefined) return ok(known);
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(${auditClientsLockKey(transaction.tenantId)})`,
  );
  // Another transaction may have numbered it while this one waited for the lock.
  const numbered = await findClientNumber(transaction, clientId);
  if (numbered !== undefined) return ok(numbered);
  const row = rowOf(
    await transaction.database
      .insert(auditClient)
      .values({
        tenantId: transaction.tenantId,
        clientId,
        number: sql`(select coalesce(max(${auditClient.number}), 0) + 1 from ${auditClient} where ${auditClient.tenantId} = ${transaction.tenantId})`,
      })
      .returning({ number: auditClient.number }),
    "The client was not numbered.",
  );
  return row.isOk ? ok(row.value.number) : row;
}
