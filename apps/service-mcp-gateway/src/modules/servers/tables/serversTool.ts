import { foreignKey, jsonb, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { serversServer } from "./serversServer.ts";

/**
 * A tool of a registered server as its last discovery found it, like its
 * SpiceDB object `mcp_gateway/tool:<id>` (ADR 0001 §2): the definition as
 * the server listed it and the stored mapping of its exposed name (ADR 0002
 * §3.4), which is never derived again.
 */
export const serversTool = mcpGatewaySchema.table(
  "servers_tool",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** `tol_…`. */
    id: text("id").notNull(),
    /** The server that serves the tool. */
    serverId: text("server_id").notNull(),
    /** The tool's name at the server. */
    name: text("name").notNull(),
    /** The name clients see: `<prefix>__<name>`, or a derived one that fits (ADR 0002 §3.3). */
    exposedName: text("exposed_name").notNull(),
    /** The definition as `tools/list` returned it, every field kept. */
    definition: jsonb("definition").$type<Record<string, unknown>>().notNull(),
    /** When the tool was first discovered. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uniqueIndex("servers_tool_name").on(table.tenantId, table.serverId, table.name),
    uniqueIndex("servers_tool_exposed_name").on(table.tenantId, table.exposedName),
    foreignKey({
      name: "servers_tool_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    tenantIsolationPolicy(),
  ],
);
