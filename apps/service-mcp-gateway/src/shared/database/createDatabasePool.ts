import postgres, { type Sql } from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../config/invalidConnectionUrl.ts";

/**
 * Creates the connection pool of the application role. It connects lazily,
 * on the first query, so the service starts while PostgreSQL is still
 * unreachable and reports it through readiness. A URL the driver cannot
 * parse fails without repeating it.
 */
export function createDatabasePool(config: Pick<GatewayConfig, "database">): Sql {
  try {
    return postgres(config.database.url, { max: config.database.poolSize, onnotice: () => {} });
  } catch {
    throw invalidConnectionUrl("products.mcp-gateway.database.url");
  }
}
