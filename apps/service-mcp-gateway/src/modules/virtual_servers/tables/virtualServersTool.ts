import { foreignKey, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { virtualServersServer } from "./virtualServersServer.ts";

/**
 * A tool selected for a virtual server, with the mapping of its exposed
 * name to its server and upstream name as it was selected (ADR 0002 §3.4).
 * It refers to the tool by id without a foreign key: a tool whose server
 * is removed, or that its server no longer lists, stays selected but is
 * unavailable (ADR 0012 §4).
 */
export const virtualServersTool = mcpGatewaySchema.table(
  "virtual_servers_tool",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The virtual server. */
    virtualServerId: text("virtual_server_id").notNull(),
    /** The selected tool, `tol_…`. */
    toolId: text("tool_id").notNull(),
    /** The server that served the tool when it was selected. */
    serverId: text("server_id").notNull(),
    /** The tool's name at the server. */
    name: text("name").notNull(),
    /** The name clients see, unique within the virtual server. */
    exposedName: text("exposed_name").notNull(),
    /** When the tool was selected. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.virtualServerId, table.toolId] }),
    uniqueIndex("virtual_servers_tool_exposed_name").on(
      table.tenantId,
      table.virtualServerId,
      table.exposedName,
    ),
    foreignKey({
      name: "virtual_servers_tool_virtual_server",
      columns: [table.tenantId, table.virtualServerId],
      foreignColumns: [virtualServersServer.tenantId, virtualServersServer.id],
    }).onDelete("cascade"),
    tenantIsolationPolicy(),
  ],
);
