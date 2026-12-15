import { sql } from "drizzle-orm";
import { check, foreignKey, jsonb, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { serversServer } from "./serversServer.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * A tool of a registered server as its last discovery or check found it,
 * like its SpiceDB object `mcp_gateway/tool:<id>`: the
 * definition as the server listed it, the stored mapping of its exposed
 * name, which is never derived again, and the definition
 * an approver approved, pinned by its hash.
 */
export const serversTool = mcpGatewaySchema.table(
  "servers_tool",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The server that serves the tool. */
    serverId: text("server_id").notNull(),
    /** The tool's name at the server. */
    name: text("name").notNull(),
    /** The name clients see: `<prefix>__<name>`, or a derived one that fits. */
    exposedName: text("exposed_name").notNull(),
    /** The definition as `tools/list` last returned it, every field kept. */
    definition: jsonb("definition").$type<Record<string, unknown>>().notNull(),
    /** SHA-256 of the canonical form of `definition`. */
    definitionHash: text("definition_hash").notNull(),
    /** `pending_approval`, `approved`, `changed` or `rejected`. */
    status: text("status").notNull(),
    /** The definition last approved, kept while a change waits, for the diff; `null` until one is approved. */
    approvedDefinition: jsonb("approved_definition").$type<Record<string, unknown>>(),
    /** The pinned hash: SHA-256 of the canonical form of `approvedDefinition`. */
    approvedDefinitionHash: text("approved_definition_hash"),
    /** When the pinned definition was approved. */
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    /** When the tool was first discovered. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("servers_tool"),
    uniqueIndex("servers_tool_name").on(table.tenantId, table.serverId, table.name),
    uniqueIndex("servers_tool_exposed_name").on(table.tenantId, table.exposedName),
    foreignKey({
      name: "servers_tool_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    check("servers_tool_status", sql`status in ('pending_approval', 'approved', 'changed', 'rejected')`),
    check(
      "servers_tool_approved_definition",
      sql`(approved_definition is null) = (approved_definition_hash is null) and (approved_definition is null) = (approved_at is null)`,
    ),
    // A served tool is exactly its pinned definition.
    check(
      "servers_tool_approved_pinned",
      sql`status <> 'approved' or (approved_definition_hash is not null and approved_definition_hash = definition_hash)`,
    ),
    tenantIsolationPolicy(),
  ],
);
