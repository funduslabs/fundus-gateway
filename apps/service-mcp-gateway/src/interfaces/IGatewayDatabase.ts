import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Sql } from "postgres";
import type { IConnectionTimeouts } from "./IConnectionTimeouts.ts";

/**
 * The Drizzle database of the application role: the pool every request and
 * the outbox dispatcher use. Repositories receive a transaction of it,
 * never the database itself; `$client` is the pool, closed at shutdown, and
 * `connectionTimeouts` counts who waited for it in vain.
 */
export type IGatewayDatabase = PostgresJsDatabase & {
  readonly $client: Sql;
  readonly connectionTimeouts: IConnectionTimeouts;
};
