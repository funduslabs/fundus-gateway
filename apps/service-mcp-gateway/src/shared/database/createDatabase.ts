import { attemptSync, err, type IError, type IResult } from "@fundusstack/core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../config/invalidConnectionUrl.ts";
import type { GatewayDatabase } from "./interfaces/GatewayDatabase.ts";

/**
 * Creates the Drizzle database on a connection pool of the application
 * role: the pool of `database.poolSize` by default, or another one, such
 * as the pool of audit exports. It connects lazily, on the first query, so the service starts while
 * PostgreSQL is still unreachable and reports it through readiness. A URL
 * the driver cannot parse fails without repeating it.
 */
export function createDatabase(
  config: Pick<GatewayConfig, "database">,
  pool: { readonly size: number; readonly name: string } = {
    size: config.database.poolSize,
    name: "service-mcp-gateway",
  },
): IResult<GatewayDatabase, IError<"invalid_config">> {
  const created = attemptSync(() => {
    const client = postgres(config.database.url, {
      max: pool.size,
      onnotice: () => {},
      connection: { application_name: pool.name },
    });
    return drizzle({ client });
  });
  return created.isOk ? created : err(invalidConnectionUrl("products.mcp-gateway.database.url"));
}
