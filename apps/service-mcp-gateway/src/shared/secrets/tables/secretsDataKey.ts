import { sql } from "drizzle-orm";
import { integer, pgPolicy, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../database/tenantIsolationPolicy.ts";

/**
 * The wrapped data keys of envelope encryption (`@fundusstack/secrets`): one
 * row per tenant and version. A data key is stored only encrypted with the
 * master key of `keyManagement`; the secrets of the tenant are encrypted
 * with it. The rewrap after a master key rotation reads the tenants of every
 * row (`app.data_key_rewrap`, never writing), then wraps each tenant's keys
 * again in a transaction of that tenant.
 */
export const secretsDataKey = mcpGatewaySchema.table(
  "secrets_data_key",
  {
    /** The tenant the key belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** 1 for the first key of the tenant, one more for every rotation. */
    version: integer("version").notNull(),
    /** The data key, encrypted with the master key. */
    wrappedKey: text("wrapped_key").notNull(),
    /** When the key was created. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.version] }),
    tenantIsolationPolicy(),
    pgPolicy("data_key_rewrap", {
      as: "permissive",
      for: "select",
      using: sql`current_setting('app.data_key_rewrap', true) = 'on'`,
    }),
  ],
);
