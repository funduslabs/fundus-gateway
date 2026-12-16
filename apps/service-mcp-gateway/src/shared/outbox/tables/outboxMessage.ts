import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgPolicy,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../database/mcpGatewaySchema.ts";

/**
 * The gateway's outbox, the columns of `outboxTableSql`
 * of `@fundusstack/events-server`: a state change writes its event and its
 * relationship changes here in its own tenant transaction; the dispatcher
 * delivers them. Requests see only their tenant's messages; the
 * dispatcher's transactions (`app.outbox_dispatcher`) see all.
 */
export const outboxMessage = mcpGatewaySchema.table(
  "outbox_message",
  {
    /** Tenant of the message; from the state change's transaction. */
    tenantId: uuid("tenant_id").notNull(),
    /** Message id, a UUIDv7 of `@fundusstack/events-server`. */
    id: uuid("id").notNull(),
    /** The event or relationship change, as `@fundusstack/events-server` writes it. */
    payload: jsonb("payload").notNull(),
    /** `pending`, `processed` or `dead`. */
    status: text("status").notNull().default("pending"),
    /** Delivery attempts so far. */
    attempts: integer("attempts").notNull().default(0),
    /** When the message is due (next retry). */
    availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
    /** Until when the replica that claimed it holds it. */
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    /** Reason of the last failed attempt. */
    lastError: text("last_error"),
    /** When the message was written. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When it was delivered. */
    processedAt: timestamp("processed_at", { withTimezone: true }),
    /** Queue order: the commit order of a tenant's relationship changes. */
    position: bigint("position", { mode: "number" }).generatedAlwaysAsIdentity(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    index("outbox_message_pending")
      .on(table.availableAt)
      .where(sql`status = 'pending'`),
    index("outbox_message_pending_position")
      .on(table.tenantId, table.position)
      .where(sql`status = 'pending'`),
    index("outbox_message_processed")
      .on(table.processedAt)
      .where(sql`status = 'processed'`),
    pgPolicy("tenant_isolation", {
      as: "permissive",
      for: "all",
      using: sql`tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid`,
      withCheck: sql`tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid`,
    }),
    pgPolicy("outbox_dispatcher", {
      as: "permissive",
      for: "all",
      using: sql`current_setting('app.outbox_dispatcher', true) = 'on'`,
      withCheck: sql`current_setting('app.outbox_dispatcher', true) = 'on'`,
    }),
    check("outbox_message_status", sql`status in ('pending', 'processed', 'dead')`),
  ],
);
