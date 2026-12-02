import postgres, { type Sql } from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";

/**
 * Creates the connection pool of the application role. It connects lazily,
 * on the first query, so the service starts while PostgreSQL is still
 * unreachable and reports it through readiness.
 */
export function createDatabasePool(config: Pick<GatewayConfig, "database">): Sql {
  return postgres(config.database.url, { max: config.database.poolSize, onnotice: () => {} });
}
