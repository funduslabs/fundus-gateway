import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../config/invalidConnectionUrl.ts";
import type { GatewayDatabase } from "./interfaces/GatewayDatabase.ts";

/**
 * Creates the Drizzle database on the connection pool of the application
 * role. It connects lazily, on the first query, so the service starts while
 * PostgreSQL is still unreachable and reports it through readiness. A URL
 * the driver cannot parse fails without repeating it.
 */
export function createDatabase(config: Pick<GatewayConfig, "database">): GatewayDatabase {
  try {
    const client = postgres(config.database.url, {
      max: config.database.poolSize,
      onnotice: () => {},
      connection: { application_name: "service-mcp-gateway" },
    });
    return drizzle({ client });
  } catch {
    throw invalidConnectionUrl("products.mcp-gateway.database.url");
  }
}
