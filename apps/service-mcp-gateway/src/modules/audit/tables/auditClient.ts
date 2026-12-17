import { sql } from "drizzle-orm";
import { check, integer, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";

/**
 * The number of each MCP client of a tenant, in the order the client first
 * appeared in the audit log: the audit API names it "Client 1", "Client 2",
 * …, never by its `client_id` or its registered name, which a client that
 * registers itself may choose to name a person. Only an approved
 * re-identification discloses the `client_id` behind a number. A number is
 * never reused; the rows go only with the tenant.
 */
export const auditClient = mcpGatewaySchema.table(
  "audit_client",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The OAuth application of the JWT's `act`. */
    clientId: text("client_id").notNull(),
    /** 1 for the tenant's first client, then one more for each new one. */
    number: integer("number").notNull(),
    /** When the client first appeared. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.clientId] }),
    unique("audit_client_number").on(table.tenantId, table.number),
    check("audit_client_number_positive", sql`number > 0`),
    tenantIsolationPolicy(),
  ],
);
