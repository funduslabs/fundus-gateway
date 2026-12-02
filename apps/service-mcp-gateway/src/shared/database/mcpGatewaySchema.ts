import { pgSchema } from "drizzle-orm/pg-core";

/**
 * The PostgreSQL schema of the gateway (ADR G-0011 §2.5). Every table of the
 * service lives in it, named `<module>_<entity>` (`gateway_tenant`); the
 * outbox (`outbox_message`) belongs to no module.
 */
export const mcpGatewaySchema = pgSchema("mcp_gateway");
