import type { IGatewayConfig } from "./IGatewayConfig.ts";

/**
 * What `migrateDatabase` needs.
 */
export interface IMigrateDatabaseArgs {
  /** The configuration with both database URLs. */
  readonly config: Pick<IGatewayConfig, "database">;
  /** Aborted when the service stops: closes the migration connection, also while it waits for the lock. */
  readonly signal: AbortSignal;
}
