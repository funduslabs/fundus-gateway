import { attemptSync, err, type IError, type IResult } from "@fundusstack/core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";
import type { IGatewayDatabase } from "../interfaces/IGatewayDatabase.ts";

/**
 * Creates the Drizzle database on a connection pool of the application
 * role: the pool of `database.poolSize` by default, or another one, such
 * as the pool of audit exports. It connects lazily, on the first query, so the service starts while
 * PostgreSQL is still unreachable and reports it through readiness. A URL
 * the driver cannot parse fails without repeating it.
 *
 * @param config - The gateway's configuration, whose `database` holds the URL and the pool size.
 * @param pool - The pool's most connections and its application name; by default the service's own pool.
 * @returns The database, or `invalid_config` when the URL cannot be parsed.
 */
export function createDatabase(
  config: Pick<IGatewayConfig, "database">,
  pool: { readonly size: number; readonly name: string } = {
    size: config.database.poolSize,
    name: "service-mcp-gateway",
  },
): IResult<IGatewayDatabase, IError<"invalid_config">> {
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
