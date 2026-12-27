import { type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { DATA_KEY_POOL_SIZE } from "../constants/DATA_KEY_POOL_SIZE.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { createDatabase } from "../repositories/createDatabase.ts";
import { createErasureJournalDatabase } from "../repositories/createErasureJournalDatabase.ts";

/**
 * The database pool, the pool of the data keys, the pool of exports and the
 * pool of the erasure journal. A transaction may wait for a connection of
 * another pool, never of its own: the data keys and the journal are read
 * inside the transactions of requests, and nothing inside theirs asks for a
 * further connection.
 *
 * @param config - The gateway's configuration.
 * @returns The pools, or the error of the first that cannot be created.
 */
export function createDatabases(
  config: IGatewayConfig,
): IResult<
  Pick<IApplicationContext, "database" | "dataKeyDatabase" | "exportDatabase" | "erasureJournalDatabase">,
  IError
> {
  const { poolSize, exportPoolSize, connectionTimeout } = config.database;
  const database = createDatabase(config, {
    size: poolSize,
    name: "service-mcp-gateway",
    connectionTimeoutMs: connectionTimeout,
  });
  if (!database.isOk) return database;
  const dataKeyDatabase = createDatabase(config, {
    size: DATA_KEY_POOL_SIZE,
    name: "service-mcp-gateway-data-keys",
    connectionTimeoutMs: connectionTimeout,
  });
  if (!dataKeyDatabase.isOk) return dataKeyDatabase;
  // Without a time limit: a further export waits until a running one has been downloaded.
  const exportDatabase = createDatabase(config, { size: exportPoolSize, name: "service-mcp-gateway-export" });
  if (!exportDatabase.isOk) return exportDatabase;
  const erasureJournalDatabase = createErasureJournalDatabase(config);
  if (!erasureJournalDatabase.isOk) return erasureJournalDatabase;
  return ok({
    database: database.value,
    dataKeyDatabase: dataKeyDatabase.value,
    exportDatabase: exportDatabase.value,
    erasureJournalDatabase: erasureJournalDatabase.value,
  });
}
