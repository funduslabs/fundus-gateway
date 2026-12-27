import { ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IDataKeyStore } from "@fundusstack/server-sdk/secrets";
import { and, eq } from "drizzle-orm";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";
import type { IBackgroundTenantTransactionArgs } from "../interfaces/IBackgroundTenantTransactionArgs.ts";
import { rejectedValueOf } from "../services/rejectedValueOf.ts";
import { secretsDataKey } from "../tables/secretsDataKey.ts";

/**
 * Replaces a data key's wrapped key, only while it is still wrapped as `from`.
 *
 * @param context - The database context whose pool runs the tenant transaction.
 * @param input - The owner, the key's version, and the wrapped key before and after.
 * @returns Nothing; rejects on a failure.
 */
function replaceDataKey(
  context: IDatabaseContext,
  input: Parameters<IDataKeyStore["replace"]>[0],
): Promise<void> {
  const { owner, version, from, to } = input;
  return runDataKeyTransaction(context, {
    tenantId: owner,
    work: async ({ database }) => {
      await database
        .update(secretsDataKey)
        .set({ wrappedKey: to })
        .where(
          and(
            eq(secretsDataKey.tenantId, owner),
            eq(secretsDataKey.version, version),
            eq(secretsDataKey.wrappedKey, from),
          ),
        );
      return ok(undefined);
    },
  });
}

/**
 * The data keys in `secrets_data_key`. Every call runs in a transaction of
 * its owner, a tenant, so row-level security admits only that tenant's keys.
 * It is not refused while the tenant is purged: the purge removes the keys
 * last. A key is often needed inside a transaction of `database`, so the
 * pool here is another one (`dataKeyDatabase`): the calls that hold every
 * connection of `database` never keep the key they wait for from being
 * read or stored. `IDataKeyStore` rejects on a failure, so a failed transaction is
 * thrown.
 *
 * @param context - The database context whose pool runs each call's tenant transaction.
 * @returns The store that lists, inserts, replaces and removes a tenant's data keys.
 */
export function createDataKeyStore(context: IDatabaseContext): IDataKeyStore {
  return {
    list: (owner) =>
      runDataKeyTransaction(context, {
        tenantId: owner,
        work: async ({ database }) => {
          const rows = await database.select().from(secretsDataKey).where(eq(secretsDataKey.tenantId, owner));
          return ok(rows.map(({ tenantId, ...row }) => ({ ...row, owner: tenantId })));
        },
      }),
    insert: ({ owner, ...row }) =>
      runDataKeyTransaction(context, {
        tenantId: owner,
        work: async ({ database }) => {
          await database
            .insert(secretsDataKey)
            .values({ tenantId: owner, ...row })
            .onConflictDoNothing();
          return ok(undefined);
        },
      }),
    replace: (input) => replaceDataKey(context, input),
    remove: (owner) =>
      runDataKeyTransaction(context, {
        tenantId: owner,
        work: async ({ database }) => {
          await database.delete(secretsDataKey).where(eq(secretsDataKey.tenantId, owner));
          return ok(undefined);
        },
      }),
  };
}

/**
 * `runTenantTransaction` for `IDataKeyStore` of `@fundusstack/server-sdk/secrets`, whose
 * methods reject on a failure: the failure is thrown as it was (`rejectedValueOf`).
 */
async function runDataKeyTransaction<TValue>(
  context: IDatabaseContext,
  input: IBackgroundTenantTransactionArgs<TValue, IRequestError>,
): Promise<TValue> {
  return rejectedValueOf(await runTenantTransaction(context, input));
}
