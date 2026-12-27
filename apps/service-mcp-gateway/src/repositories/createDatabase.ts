import { attemptSync, err, type IError, type IResult } from "@fundusstack/platform-sdk/core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";
import type { IGatewayDatabase } from "../interfaces/IGatewayDatabase.ts";
import { countConnectionTimeouts } from "../services/countConnectionTimeouts.ts";

/**
 * Creates the Drizzle database on a connection pool of the application
 * role. It connects lazily, on the first query, so the service starts while
 * PostgreSQL is still unreachable and reports it through readiness. A URL
 * the driver cannot parse fails without repeating it. With
 * `connectionTimeoutMs`, a transaction that waits longer for a free
 * connection fails (`runTransaction`) instead of waiting for good.
 *
 * @param config - The gateway's configuration, whose `database` holds the URL.
 * @param pool - The pool's most connections, its application name and how long to wait for one of them, without a limit when absent.
 * @returns The database, or `invalid_config` when the URL cannot be parsed.
 */
export function createDatabase(
  config: Pick<IGatewayConfig, "database">,
  pool: { readonly size: number; readonly name: string; readonly connectionTimeoutMs?: number },
): IResult<IGatewayDatabase, IError<"invalid_config">> {
  const created = attemptSync(() => {
    const client = postgres(config.database.url, {
      max: pool.size,
      // In seconds; 0 waits for as long as it takes.
      queue_timeout: (pool.connectionTimeoutMs ?? 0) / 1000,
      onnotice: () => {},
      connection: { application_name: pool.name },
    });
    return Object.assign(drizzle({ client }), { connectionTimeouts: countConnectionTimeouts() });
  });
  return created.isOk ? created : err(invalidConnectionUrl("products.mcp-gateway.database.url"));
}
