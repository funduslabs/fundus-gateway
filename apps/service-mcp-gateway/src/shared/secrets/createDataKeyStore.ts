import type { DataKeyStore } from "@fundusstack/secrets";
import { and, eq } from "drizzle-orm";
import type { DatabaseContext } from "../database/interfaces/DatabaseContext.ts";
import { runTenantTransaction } from "../database/runTenantTransaction.ts";
import { secretsDataKey } from "./tables/secretsDataKey.ts";

/**
 * The data keys in `secrets_data_key`. Every call runs in a transaction of
 * its owner, a tenant, so row-level security admits only that tenant's keys.
 * It is not refused while the tenant is purged: the purge removes the keys
 * last.
 */
export function createDataKeyStore(context: DatabaseContext): DataKeyStore {
  return {
    list: (owner) =>
      runTenantTransaction(context, {
        tenantId: owner,
        work: async ({ database }) => {
          const rows = await database.select().from(secretsDataKey).where(eq(secretsDataKey.tenantId, owner));
          return rows.map(({ tenantId, ...row }) => ({ ...row, owner: tenantId }));
        },
      }),
    insert: ({ owner, ...row }) =>
      runTenantTransaction(context, {
        tenantId: owner,
        work: async ({ database }) => {
          await database
            .insert(secretsDataKey)
            .values({ tenantId: owner, ...row })
            .onConflictDoNothing();
        },
      }),
    replace: ({ owner, version, from, to }) =>
      runTenantTransaction(context, {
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
        },
      }),
    remove: (owner) =>
      runTenantTransaction(context, {
        tenantId: owner,
        work: async ({ database }) => {
          await database.delete(secretsDataKey).where(eq(secretsDataKey.tenantId, owner));
        },
      }),
  };
}
