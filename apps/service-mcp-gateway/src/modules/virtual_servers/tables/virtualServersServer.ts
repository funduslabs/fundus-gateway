import { index, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * A virtual server: a bundle of tools of several servers under one MCP URL,
 * `/api/mcp-gateway/v1/mcp/{slug}`. It is no SpiceDB object and no access
 * boundary; its tools are `virtual_servers_tool`.
 */
export const virtualServersServer = mcpGatewaySchema.table(
  "virtual_servers_server",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** Display name. */
    name: text("name").notNull(),
    /** The path segment of its MCP URL, unique per tenant and immutable. */
    slug: text("slug").notNull(),
    /** What the virtual server is for; empty when none was given. */
    description: text("description").notNull().default(""),
    /** When the virtual server was created. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("virtual_servers_server"),
    uniqueIndex("virtual_servers_server_slug").on(table.tenantId, table.slug),
    index("virtual_servers_server_created").on(table.tenantId, table.createdAt, table.id),
    tenantIsolationPolicy(),
  ],
);
