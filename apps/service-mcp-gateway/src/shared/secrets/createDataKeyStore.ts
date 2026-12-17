import { ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { DataKeyStore } from "@fundusstack/secrets";
import { and, eq } from "drizzle-orm";
import type { DatabaseContext } from "../database/interfaces/DatabaseContext.ts";
import { runTenantTransaction } from "../database/runTenantTransaction.ts";
import type { BackgroundTenantTransactionInput } from "../database/interfaces/BackgroundTenantTransactionInput.ts";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";
import { secretsDataKey } from "./tables/secretsDataKey.ts";

/**
 * The data keys in `secrets_data_key`. Every call runs in a transaction of
 * its owner, a tenant, so row-level security admits only that tenant's keys.
 * It is not refused while the tenant is purged: the purge removes the keys
 * last. `DataKeyStore` rejects on a failure, so a failed transaction is
 * thrown.
 */
export function createDataKeyStore(context: DatabaseContext): DataKeyStore {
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
    replace: ({ owner, version, from, to }) =>
      runDataKeyTransaction(context, {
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
      }),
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
 * `runTenantTransaction` for `DataKeyStore` of `@fundusstack/secrets`, whose
 * methods reject on a failure: the failure is thrown as it was (`rethrownValueOf`).
 */
async function runDataKeyTransaction<TValue>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TValue, RequestError>,
): Promise<TValue> {
  return rethrownValueOf(await runTenantTransaction(context, input));
}
